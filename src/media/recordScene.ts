const frameRate = 30;
const maxDuration = 60_000;

function drawBackdrop(context: CanvasRenderingContext2D, width: number, height: number, backdrop: string, picture?: HTMLImageElement) {
  if (picture) {
    const scale = Math.max(width / picture.naturalWidth, height / picture.naturalHeight);
    const w = picture.naturalWidth * scale;
    const h = picture.naturalHeight * scale;
    context.drawImage(picture, (width - w) / 2, (height - h) / 2, w, h);
    return;
  }
  const studio = backdrop !== 'cold' && backdrop !== 'neutral';
  const centerY = studio ? .46 : .5;
  context.save();
  context.scale(width, height);
  const gradient = context.createRadialGradient(.5, centerY, 0, .5, centerY, .75);
  const colors = backdrop === 'cold' ? ['#4a6370', '#12191f']
    : backdrop === 'neutral' ? ['#494942', '#141614'] : ['#2b2b30', '#202023', '#151517'];
  gradient.addColorStop(0, colors[0]);
  if (studio) gradient.addColorStop(.42, colors[1]);
  gradient.addColorStop(studio ? .83 : 1, colors[colors.length - 1]);
  context.fillStyle = gradient;
  context.fillRect(0, 0, 1, 1);
  context.restore();
}

export async function recordScene({
  canvas, stage, subscribe, signal, onTime, onFinish,
}: {
  canvas: HTMLCanvasElement;
  stage: HTMLElement;
  subscribe: (draw: (frame: HTMLCanvasElement) => void) => (() => void) | undefined;
  signal: AbortSignal;
  onTime: (seconds: number) => void;
  onFinish: (file?: Blob) => void;
}) {
  const size = canvas.getBoundingClientRect();
  if (!size.width || !size.height) throw new Error('Empty scene');
  const scale = Math.min(1, 1920 / size.width, 1080 / size.height);
  const output = document.createElement('canvas');
  output.width = Math.max(2, 2 * Math.floor(size.width * scale / 2));
  output.height = Math.max(2, 2 * Math.floor(size.height * scale / 2));
  const { width, height } = output;
  const context = output.getContext('2d', { alpha: false });
  if (!context) throw new Error('Canvas unavailable');
  const background = document.createElement('canvas');
  background.width = width;
  background.height = height;
  const backgroundContext = background.getContext('2d', { alpha: false });
  if (!backgroundContext) throw new Error('Canvas unavailable');
  const builtIn = stage.querySelector('.df-stage-light');
  const custom = stage.querySelector<HTMLImageElement>('.df-custom-background');
  const imageURL = custom?.currentSrc || custom?.src || (builtIn && /^url\(["']?(.*?)["']?\)$/.exec(getComputedStyle(builtIn).backgroundImage)?.[1]);
  let picture: HTMLImageElement | undefined;
  if (imageURL) {
    picture = new Image();
    picture.src = imageURL;
    await picture.decode();
  }
  signal.throwIfAborted();
  drawBackdrop(backgroundContext, width, height, stage.dataset.background ?? 'studio', picture);
  context.drawImage(background, 0, 0);

  const mimeType = ['video/webm;codecs=vp8', 'video/mp4', 'video/webm'].find(type => MediaRecorder.isTypeSupported(type));
  const stream = output.captureStream(frameRate);
  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 5_000_000 });
  } catch (error) {
    stream.getTracks().forEach(track => track.stop());
    throw error;
  }
  const chunks: Blob[] = [];
  let failed = false;
  let lastFrame = -Infinity;
  let elapsed = 0;
  const start = performance.now();
  const draw = (source: HTMLCanvasElement) => {
    const now = performance.now();
    if (now - lastFrame < 1000 / frameRate - 2 || !source.width || !source.height) return;
    lastFrame = now;
    const fit = Math.min(width / source.width, height / source.height);
    const w = source.width * fit;
    const h = source.height * fit;
    context.drawImage(background, 0, 0);
    context.drawImage(source, (width - w) / 2, (height - h) / 2, w, h);
    const seconds = Math.floor((now - start) / 1000);
    if (seconds !== elapsed) { elapsed = seconds; onTime(seconds); }
  };
  const unsubscribe = subscribe(draw);
  const stop = () => {
    if (recorder.state === 'inactive') return;
    unsubscribe?.();
    recorder.stop();
  };
  const deadline = window.setTimeout(stop, maxDuration);
  const cleanup = () => {
    unsubscribe?.();
    clearTimeout(deadline);
    signal.removeEventListener('abort', stop);
    stream.getTracks().forEach(track => track.stop());
  };
  recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
  recorder.onerror = () => { failed = true; stop(); };
  recorder.onstop = () => {
    cleanup();
    onFinish(!failed && chunks.length ? new Blob(chunks, { type: recorder.mimeType || chunks[0].type }) : undefined);
  };
  try {
    if (!unsubscribe) throw new Error('Renderer unavailable');
    recorder.start(1000);
    signal.addEventListener('abort', stop, { once: true });
  } catch (error) {
    cleanup();
    throw error;
  }
  return stop;
}

export function downloadSceneVideo(file: Blob, hero: string) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = `dota-forge-${hero}.${file.type.startsWith('video/mp4') ? 'mp4' : 'webm'}`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
