const KEY = 'ultima-guardia-loading-image';

function show(image) {
  const menu = document.getElementById('main-menu');
  menu.classList.toggle('personal-capture', !!image);
  menu.style.setProperty('--personal-capture', image ? 'url("' + image + '")' : 'none');
}

export function loadCapture() {
  try {
    const image = localStorage.getItem(KEY);
    if (image?.startsWith('data:image/jpeg;base64,')) show(image);
  } catch { /* The default artwork is bundled. */ }
}

export async function setCapture(file) {
  let url;
  try {
    if (!file) {
      localStorage.removeItem(KEY);
      show(null);
      return 'La próxima carga usará el arte de la terminal.';
    }
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
      return 'Elige una imagen PNG, JPEG o WebP.';
    url = URL.createObjectURL(file);
    const source = new Image();
    source.src = url;
    await source.decode();
    const scale = Math.min(1, 1440 / Math.max(source.naturalWidth, source.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(source.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(source.naturalHeight * scale));
    canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
    const image = canvas.toDataURL('image/jpeg', .76);
    localStorage.setItem(KEY, image);
    show(image);
    return 'Captura guardada para la próxima carga.';
  } catch {
    return 'No se pudo guardar la captura en este navegador.';
  } finally {
    if (url) URL.revokeObjectURL(url);
  }
}
