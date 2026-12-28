import {fetchModel3dFile, fetchModel3dFileAdmin} from '../service/Model3dService.js';

export function model3dFileName({name, prompt, modelId}, format) {
    const slug = (name || prompt || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, 40)
        .replace(/^-+|-+$/g, '');

    return `${slug || '3d-model'}-${modelId.slice(0, 8)}.${format}`;
}

function saveBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export async function downloadModel3d(model, format, admin = false) {
    const fetchFile = admin ? fetchModel3dFileAdmin : fetchModel3dFile;

    saveBlob(await fetchFile(model.modelId, format), model3dFileName(model, format));
}
