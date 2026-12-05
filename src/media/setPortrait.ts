/** Copy the just-rendered loadout once, while WebGL's drawing buffer is available. */
export async function setPortrait(canvas: HTMLCanvasElement, address: string) {
  await new Promise(requestAnimationFrame);
  if (!canvas.isConnected || location.hash !== address || !canvas.width || !canvas.height) return;
  const thumbnail = document.createElement('canvas');
  thumbnail.height = 240;
  const aspect = 1.65;
  const cropWidth = Math.min(canvas.width, canvas.height * aspect);
  const cropHeight = Math.min(canvas.height, cropWidth / aspect);
  thumbnail.width = Math.round(thumbnail.height * cropWidth / cropHeight);
  const ctx = thumbnail.getContext('2d');
  if (!ctx) return;
  ctx.drawImage(canvas, (canvas.width - cropWidth) / 2, (canvas.height - cropHeight) * .43,
    cropWidth, cropHeight, 0, 0, thumbnail.width, thumbnail.height);
  const pixels = ctx.getImageData(0, 0, thumbnail.width, thumbnail.height);
  if (!pixels.data.some((value, i) => i % 4 === 3 && value > 32)) return;
  return thumbnail.toDataURL('image/webp', .88);
}
