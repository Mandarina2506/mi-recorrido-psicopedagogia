'use strict';

const DB_NAME = 'mi-recorrido-psicopedagogia';
const DB_VERSION = 1;
const STORE_NAME = 'workspace';
const MAX_FILE_SIZE = 50 * 1024 * 1024;

let db = null;
let state = { years: [] };
let saveQueue = Promise.resolve();
let activeTab = 'materials';
let editingSummaryId = null;
let toastTimer = null;
const objectUrls = new Map();

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function uid() {
  return window.crypto?.randomUUID?.() || `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function escapeHTML(value = '') {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('Este navegador no permite guardar archivos localmente.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) database.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('No se pudo abrir el almacenamiento.'));
  });
}

function readStoredState() {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly');
    const request = transaction.objectStore(STORE_NAME).get('main');
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
}

function persistState() {
  if (!db) return Promise.reject(new Error('El almacenamiento local no está disponible.'));
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).put(state, 'main');
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error('No se pudieron guardar los cambios.'));
    transaction.onabort = () => reject(transaction.error || new Error('Se canceló el guardado.'));
  });
}

function saveState() {
  saveQueue = saveQueue.catch(() => {}).then(() => persistState());
  return saveQueue.catch(error => {
    console.error(error);
    showToast('No se pudo guardar. Revisá el espacio disponible del navegador.');
  });
}

function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
}

function formatSize(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function dateLabel(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

function allSubjects() {
  return state.years.flatMap(year => year.subjects.map(subject => ({ year, subject })));
}

function getYear(yearId) {
  return state.years.find(year => year.id === yearId);
}

function getSubject(yearId, subjectId) {
  const year = getYear(yearId);
  return year?.subjects.find(subject => subject.id === subjectId);
}

function percentFor(subjects) {
  if (!subjects.length) return 0;
  return Math.round((subjects.filter(subject => subject.status === 'approved').length / subjects.length) * 100);
}

function statusName(status) {
  return ({ pending: 'Pendiente', progress: 'En curso', approved: 'Aprobada' })[status] || 'Pendiente';
}

function render() {
  const subjects = allSubjects().map(item => item.subject);
  const approved = subjects.filter(subject => subject.status === 'approved').length;
  const active = subjects.filter(subject => subject.status === 'progress').length;
  const percent = percentFor(subjects);
  $('#overall-percent').textContent = `${percent}%`;
  $('#progress-ring').style.setProperty('--progress', `${percent * 3.6}deg`);
  $('#total-subjects').textContent = subjects.length;
  $('#approved-subjects').textContent = approved;
  $('#active-subjects').textContent = active;

  const query = $('#subject-search').value.trim().toLocaleLowerCase('es');
  const yearsContainer = $('#years-container');
  const visibleYears = state.years.map((year, index) => {
    const filteredSubjects = year.subjects.filter(subject => {
      const haystack = `${subject.name} ${subject.code || ''} ${year.name}`.toLocaleLowerCase('es');
      return !query || haystack.includes(query);
    });
    return { year, index, filteredSubjects };
  }).filter(item => !query || item.filteredSubjects.length);

  yearsContainer.innerHTML = visibleYears.map(({ year, index, filteredSubjects }) => renderYear(year, index, query ? filteredSubjects : year.subjects)).join('');
  $('#empty-plan').hidden = state.years.length > 0;
  $('#no-results').hidden = !query || visibleYears.length > 0;
}

function renderYear(year, index, subjectsToShow) {
  const allCount = year.subjects.length;
  const approvedCount = year.subjects.filter(subject => subject.status === 'approved').length;
  const percent = percentFor(year.subjects);
  const subjectRows = subjectsToShow.map(subject => {
    const symbol = subject.status === 'approved' ? '✓' : subject.status === 'progress' ? '◷' : '✿';
    return `
      <button class="subject-row status-${escapeHTML(subject.status)}" type="button" data-action="open-subject" data-year-id="${escapeHTML(year.id)}" data-subject-id="${escapeHTML(subject.id)}">
        <span class="subject-symbol" aria-hidden="true">${symbol}</span>
        <span class="subject-main"><span class="subject-name">${escapeHTML(subject.name)}</span><span class="subject-meta">${subject.code ? `Código: ${escapeHTML(subject.code)} · ` : ''}${(subject.materials?.length || 0) + (subject.summaryFiles?.length || 0)} archivos · ${subject.summaries?.length || 0} resúmenes</span></span>
        <span class="status-pill ${subject.status === 'approved' ? 'approved' : subject.status === 'progress' ? 'progress' : ''}">${statusName(subject.status)}</span>
        <span class="row-arrow" aria-hidden="true">›</span>
      </button>`;
  }).join('');

  return `
    <article class="year-card">
      <div class="year-header">
        <div class="year-title-wrap">
          <span class="year-number">${index + 1}</span>
          <div class="year-heading"><h3>${escapeHTML(year.name)}</h3><p>${allCount} ${allCount === 1 ? 'materia' : 'materias'} · ${approvedCount} aprobadas</p></div>
        </div>
        <div class="year-tools">
          <div class="year-progress"><div class="year-progress-label"><span>Progreso</span><strong>${percent}%</strong></div><div class="progress-track"><span style="width:${percent}%"></span></div></div>
          <button class="button button-icon" type="button" data-action="add-subject" data-year-id="${escapeHTML(year.id)}" aria-label="Agregar materia" title="Agregar materia">＋</button>
          <button class="button button-icon" type="button" data-action="edit-year" data-year-id="${escapeHTML(year.id)}" aria-label="Editar año" title="Editar año">✎</button>
          <button class="button button-icon" type="button" data-action="delete-year" data-year-id="${escapeHTML(year.id)}" aria-label="Eliminar año" title="Eliminar año">×</button>
        </div>
      </div>
      ${subjectsToShow.length ? `<div class="subject-list">${subjectRows}</div>` : `<div class="empty-year">Todavía no agregaste materias en este año.</div>`}
      <button class="add-subject-row" type="button" data-action="add-subject" data-year-id="${escapeHTML(year.id)}">＋ Agregar materia a ${escapeHTML(year.name)}</button>
    </article>`;
}

function modalShell(title, subtitle, body, wide = false) {
  $('#modal-root').innerHTML = `
    <section class="modal-card ${wide ? 'modal-wide' : ''}" role="dialog" aria-modal="true" aria-label="${escapeHTML(title)}">
      <header class="modal-header"><div><p class="modal-kicker">MI RECORRIDO · PSICOPEDAGOGÍA</p><h2>${escapeHTML(title)}</h2>${subtitle ? `<p>${escapeHTML(subtitle)}</p>` : ''}</div><button class="icon-close" type="button" data-action="close-modal" aria-label="Cerrar">×</button></header>
      <div class="modal-body">${body}</div>
    </section>`;
  $('#modal-root').hidden = false;
  document.body.style.overflow = 'hidden';
  $('.modal-card input:not([type=file]):not([type=hidden]), .modal-card textarea, .modal-card select')?.focus();
}

function closeModal() {
  $('#modal-root').hidden = true;
  $('#modal-root').innerHTML = '';
  document.body.style.overflow = '';
  editingSummaryId = null;
}

function openYearForm(yearId = null) {
  const year = yearId ? getYear(yearId) : null;
  const suggested = `${state.years.length + 1}° año`;
  modalShell(year ? 'Editar año' : 'Agregar año', 'Organizá las materias según el plan de tu facultad.', `
    <form id="year-form" class="form-grid">
      <div class="field"><label for="year-name">Nombre del año</label><input id="year-name" name="name" maxlength="60" required value="${escapeHTML(year?.name || suggested)}" placeholder="Ej.: 1° año"></div>
      <p class="form-help">Podés usar nombres como “Primer año”, “Ciclo inicial” o el formato de tu plan.</p>
      <div class="form-actions"><button class="button button-quiet" type="button" data-action="close-modal">Cancelar</button><button class="button button-primary" type="submit">${year ? 'Guardar cambios' : 'Crear año'}</button></div>
      <input type="hidden" name="yearId" value="${escapeHTML(yearId || '')}">
    </form>`);
}

function openSubjectForm(yearId, subjectId = null) {
  const year = getYear(yearId);
  if (!year) return;
  const subject = subjectId ? getSubject(yearId, subjectId) : null;
  modalShell(subject ? 'Editar materia' : 'Agregar materia', `Año: ${year.name}`, `
    <form id="subject-form" class="form-grid">
      <div class="field"><label for="subject-name">Nombre de la materia</label><input id="subject-name" name="name" maxlength="100" required value="${escapeHTML(subject?.name || '')}" placeholder="Ej.: Psicología del desarrollo"></div>
      <div class="field"><label for="subject-code">Código o identificación <span style="font-weight:400;color:#9a8b82">(opcional)</span></label><input id="subject-code" name="code" maxlength="35" value="${escapeHTML(subject?.code || '')}" placeholder="Ej.: PSI-101"></div>
      <div class="form-actions"><button class="button button-quiet" type="button" data-action="close-modal">Cancelar</button><button class="button button-primary" type="submit">${subject ? 'Guardar cambios' : 'Agregar materia'}</button></div>
      <input type="hidden" name="yearId" value="${escapeHTML(yearId)}"><input type="hidden" name="subjectId" value="${escapeHTML(subjectId || '')}">
    </form>`);
}

function getBlobUrl(file) {
  if (!objectUrls.has(file.id)) objectUrls.set(file.id, URL.createObjectURL(file.blob));
  return objectUrls.get(file.id);
}

function fileTypeLabel(file) {
  const ext = file.name.includes('.') ? file.name.split('.').pop().slice(0, 5).toUpperCase() : 'FILE';
  return ext || 'FILE';
}

function renderFileList(files, kind) {
  if (!files.length) return `<div class="empty-content"><span>✿</span>Todavía no cargaste archivos en esta sección.</div>`;
  return `<div class="file-list">${files.map(file => `
    <div class="file-item"><span class="file-type">${escapeHTML(fileTypeLabel(file))}</span><span class="file-info"><strong title="${escapeHTML(file.name)}">${escapeHTML(file.name)}</strong><small>${formatSize(file.size)} · ${dateLabel(file.createdAt)}</small></span><span class="file-actions"><button type="button" data-action="open-file" data-kind="${kind}" data-file-id="${escapeHTML(file.id)}" title="Abrir">↗</button><button type="button" data-action="download-file" data-kind="${kind}" data-file-id="${escapeHTML(file.id)}" title="Descargar">↓</button><button type="button" data-action="delete-file" data-kind="${kind}" data-file-id="${escapeHTML(file.id)}" title="Eliminar">×</button></span></div>`).join('')}</div>`;
}

function uploadZone(kind, title, description, accept) {
  const symbol = kind === 'images' ? '▧' : '↥';
  return `<label class="upload-zone" for="detail-upload"><span class="upload-symbol" aria-hidden="true">${symbol}</span><span><strong>${title}</strong><small>${description}</small></span><input class="visually-hidden" id="detail-upload" type="file" multiple accept="${accept}" data-upload-kind="${kind}"></label>`;
}

function renderSummaries(subject) {
  const cards = (subject.summaries || []).map(summary => `
    <article class="summary-card"><div class="summary-card-head"><div><h4>${escapeHTML(summary.title)}</h4><span class="summary-date">${dateLabel(summary.updatedAt || summary.createdAt)}</span></div><div class="file-actions"><button type="button" data-action="edit-summary" data-summary-id="${escapeHTML(summary.id)}" title="Editar">✎</button><button type="button" data-action="delete-summary" data-summary-id="${escapeHTML(summary.id)}" title="Eliminar">×</button></div></div><p>${escapeHTML(summary.body)}</p></article>`).join('');
  const current = (subject.summaries || []).find(summary => summary.id === editingSummaryId);
  return `
    <div class="detail-toolbar"><div><h3>Mis resúmenes</h3><p>Escribí síntesis propias o guardá resúmenes que ya tengas.</p></div></div>
    <form id="summary-form" class="summary-editor">
      <input name="title" maxlength="100" required placeholder="Título del resumen" value="${escapeHTML(current?.title || '')}">
      <textarea name="body" required placeholder="Escribí aquí las ideas principales, conceptos y ejemplos...">${escapeHTML(current?.body || '')}</textarea>
      <div class="form-actions"><button class="button button-quiet button-small" type="button" data-action="cancel-summary">${current ? 'Cancelar edición' : 'Limpiar'}</button><button class="button button-primary button-small" type="submit">${current ? 'Guardar cambios' : 'Guardar resumen'}</button></div>
    </form>
    ${cards || `<div class="empty-content"><span>✿</span>Tus resúmenes escritos aparecerán acá.</div>`}
    <div style="margin-top:18px"><div class="detail-toolbar"><div><h3>Resúmenes adjuntos</h3><p>Subí archivos PDF, Word o texto.</p></div></div>${uploadZone('summaryFiles', 'Subir un resumen', 'PDF, DOC, DOCX o TXT · máximo 50 MB por archivo', '.pdf,.doc,.docx,.txt,.odt,.rtf')}${renderFileList(subject.summaryFiles || [], 'summaryFiles')}</div>`;
}

function renderImages(subject) {
  const images = subject.images || [];
  return `
    <div class="detail-toolbar"><div><h3>Imágenes y material visual</h3><p>Guardá fotografías de apuntes, esquemas, mapas conceptuales y gráficos.</p></div></div>
    ${uploadZone('images', 'Agregar imágenes', 'JPG, PNG, WEBP o GIF · máximo 50 MB por imagen', 'image/*')}
    ${images.length ? `<div class="image-grid">${images.map(file => `<article class="image-card"><a href="${getBlobUrl(file)}" target="_blank" rel="noopener"><img src="${getBlobUrl(file)}" alt="${escapeHTML(file.name)}" loading="lazy"></a><div class="image-caption" title="${escapeHTML(file.name)}">${escapeHTML(file.name)}</div><button class="image-delete" type="button" data-action="delete-file" data-kind="images" data-file-id="${escapeHTML(file.id)}" aria-label="Eliminar imagen">×</button></article>`).join('')}</div>` : `<div class="empty-content"><span>✿</span>Las imágenes que agregues se mostrarán acá.</div>`}`;
}

function renderSubjectTab(subject, tab) {
  if (tab === 'materials') {
    return `<div class="detail-toolbar"><div><h3>Contenido de estudio</h3><p>Reuní bibliografía, clases, guías, trabajos prácticos y documentos.</p></div></div>${uploadZone('materials', 'Subir material de estudio', 'PDF, Word, PowerPoint, Excel o archivos de texto · máximo 50 MB', '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.odt,.rtf')}${renderFileList(subject.materials || [], 'materials')}`;
  }
  if (tab === 'summaries') return renderSummaries(subject);
  if (tab === 'images') return renderImages(subject);
  return `<div class="detail-toolbar"><div><h3>Notas de la materia</h3><p>Registrá fechas, temas pendientes, dudas o recordatorios.</p></div></div><textarea class="note-area" id="subject-notes" placeholder="Escribí tus notas para esta materia...">${escapeHTML(subject.notes || '')}</textarea><div class="save-note-row"><button class="button button-primary button-small" type="button" data-action="save-notes">Guardar notas</button></div>`;
}

function openSubjectDetail(yearId, subjectId, tab = 'materials') {
  const year = getYear(yearId);
  const subject = getSubject(yearId, subjectId);
  if (!year || !subject) return;
  activeTab = tab;
  const tabs = [
    ['materials', 'Material de estudio'], ['summaries', 'Resúmenes'], ['images', 'Imágenes'], ['notes', 'Notas']
  ];
  const body = `
    <div class="detail-head"><div><h2>${escapeHTML(subject.name)}</h2><p>${escapeHTML(year.name)}${subject.code ? ` · Código: ${escapeHTML(subject.code)}` : ''}</p></div><select class="status-select" id="subject-status" aria-label="Estado de la materia"><option value="pending" ${subject.status === 'pending' ? 'selected' : ''}>Pendiente</option><option value="progress" ${subject.status === 'progress' ? 'selected' : ''}>En curso</option><option value="approved" ${subject.status === 'approved' ? 'selected' : ''}>Aprobada</option></select></div>
    <nav class="detail-tabs" aria-label="Secciones de la materia">${tabs.map(([id, label]) => `<button type="button" class="tab-button ${tab === id ? 'active' : ''}" data-action="change-tab" data-tab="${id}">${label}</button>`).join('')}</nav>
    <div class="detail-content">${renderSubjectTab(subject, tab)}</div>
    <div class="detail-footer"><button class="button button-danger button-small" type="button" data-action="delete-subject" data-year-id="${escapeHTML(yearId)}" data-subject-id="${escapeHTML(subjectId)}">Eliminar materia</button><button class="button button-quiet button-small" type="button" data-action="edit-subject" data-year-id="${escapeHTML(yearId)}" data-subject-id="${escapeHTML(subjectId)}">Editar nombre y código</button></div>
    <input type="hidden" id="active-year-id" value="${escapeHTML(yearId)}"><input type="hidden" id="active-subject-id" value="${escapeHTML(subjectId)}">`;
  modalShell('Ficha de materia', 'Tu espacio de estudio, organizado en un solo lugar.', body, true);
}

function findFiles(kind) {
  const yearId = $('#active-year-id')?.value;
  const subjectId = $('#active-subject-id')?.value;
  const subject = getSubject(yearId, subjectId);
  if (!subject) return { yearId, subjectId, subject, files: [] };
  const key = kind === 'summaryFiles' ? 'summaryFiles' : kind;
  if (!Array.isArray(subject[key])) subject[key] = [];
  return { yearId, subjectId, subject, files: subject[key], key };
}

function toDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error('No se pudo leer un archivo.'));
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBlob(dataUrl) {
  const [metadata, data] = dataUrl.split(',');
  const mime = metadata.match(/data:(.*?);base64/)?.[1] || 'application/octet-stream';
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return new Blob([bytes], { type: mime });
}

async function exportBackup() {
  try {
    await saveQueue;
    const exported = { app: 'mi-recorrido-psicopedagogia', version: 1, exportedAt: new Date().toISOString(), years: [] };
    for (const year of state.years) {
      const exportedYear = { id: year.id, name: year.name, subjects: [] };
      for (const subject of year.subjects) {
        const exportedSubject = { ...subject };
        for (const key of ['materials', 'summaryFiles', 'images']) {
          exportedSubject[key] = await Promise.all((subject[key] || []).map(async file => ({
            id: file.id, name: file.name, type: file.type, size: file.size, mime: file.mime,
            createdAt: file.createdAt, dataUrl: await toDataUrl(file.blob)
          })));
        }
        exportedYear.subjects.push(exportedSubject);
      }
      exported.years.push(exportedYear);
    }
    const blob = new Blob([JSON.stringify(exported)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `mi-recorrido-psicopedagogia-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    showToast('Copia de seguridad descargada.');
  } catch (error) {
    console.error(error);
    showToast('No se pudo crear la copia de seguridad.');
  }
}

async function importBackup(file) {
  if (!file) return;
  if (file.size > 180 * 1024 * 1024) {
    showToast('La copia supera el límite de importación de 180 MB.');
    return;
  }
  try {
    const parsed = JSON.parse(await file.text());
    if (parsed.app !== 'mi-recorrido-psicopedagogia' || !Array.isArray(parsed.years)) throw new Error('Formato de copia no válido.');
    const restoredYears = [];
    for (const sourceYear of parsed.years) {
      if (!sourceYear || typeof sourceYear.name !== 'string' || !Array.isArray(sourceYear.subjects)) continue;
      const year = { id: String(sourceYear.id || uid()), name: sourceYear.name.slice(0, 60), subjects: [] };
      for (const sourceSubject of sourceYear.subjects) {
        if (!sourceSubject || typeof sourceSubject.name !== 'string') continue;
        const subject = {
          id: String(sourceSubject.id || uid()), name: sourceSubject.name.slice(0, 100), code: String(sourceSubject.code || '').slice(0, 35),
          status: ['pending', 'progress', 'approved'].includes(sourceSubject.status) ? sourceSubject.status : 'pending',
          notes: String(sourceSubject.notes || ''), summaries: Array.isArray(sourceSubject.summaries) ? sourceSubject.summaries : [],
          materials: [], summaryFiles: [], images: []
        };
        for (const key of ['materials', 'summaryFiles', 'images']) {
          const values = Array.isArray(sourceSubject[key]) ? sourceSubject[key] : [];
          subject[key] = values.filter(item => typeof item.dataUrl === 'string').map(item => {
            const blob = dataUrlToBlob(item.dataUrl);
            return { id: String(item.id || uid()), name: String(item.name || 'archivo'), type: String(item.type || ''), mime: String(item.mime || blob.type), size: Number(item.size || blob.size), createdAt: item.createdAt || new Date().toISOString(), blob };
          });
        }
        year.subjects.push(subject);
      }
      restoredYears.push(year);
    }
    const confirmed = window.confirm('Importar esta copia reemplazará los datos que tenés guardados en este navegador. ¿Querés continuar?');
    if (!confirmed) return;
    objectUrls.forEach(url => URL.revokeObjectURL(url));
    objectUrls.clear();
    state = { years: restoredYears };
    await saveState();
    render();
    showToast('Copia importada correctamente.');
  } catch (error) {
    console.error(error);
    showToast('No se pudo importar: el archivo no parece una copia válida.');
  }
}

async function addFiles(input) {
  const kind = input.dataset.uploadKind;
  const { subject, files } = findFiles(kind);
  if (!subject || !files) return;
  const selected = [...input.files];
  if (!selected.length) return;
  let added = 0;
  for (const file of selected) {
    if (file.size > MAX_FILE_SIZE) {
      showToast(`${file.name} supera el máximo de 50 MB.`);
      continue;
    }
    if (kind === 'images' && !file.type.startsWith('image/')) {
      showToast(`${file.name} no es un archivo de imagen.`);
      continue;
    }
    files.push({
      id: uid(), name: file.name, type: file.type, mime: file.type || 'application/octet-stream',
      size: file.size, createdAt: new Date().toISOString(), blob: file.slice(0, file.size, file.type)
    });
    added++;
  }
  await saveState();
  const yearId = $('#active-year-id')?.value;
  const subjectId = $('#active-subject-id')?.value;
  render();
  openSubjectDetail(yearId, subjectId, activeTab);
  if (added) showToast(`${added} ${added === 1 ? 'archivo agregado' : 'archivos agregados'}.`);
}

function locateFile(kind, fileId) {
  const subject = getSubject($('#active-year-id')?.value, $('#active-subject-id')?.value);
  if (!subject) return null;
  const key = kind === 'summaryFiles' ? 'summaryFiles' : kind;
  return (subject[key] || []).find(file => file.id === fileId) || null;
}

function openOrDownloadFile(file, download = false) {
  if (!file?.blob) return;
  const url = getBlobUrl(file);
  if (download) {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = file.name;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
  } else if (/\.(doc|docx|ppt|pptx|xls|xlsx|odt|rtf)$/i.test(file.name)) {
    openOrDownloadFile(file, true);
    showToast('Este formato se descarga para abrirlo en una aplicación compatible.');
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

async function handleClick(event) {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const action = button.dataset.action;
  const yearId = button.dataset.yearId;
  const subjectId = button.dataset.subjectId;

  if (action === 'close-modal') return closeModal();
  if (action === 'add-first-year' || action === 'add-year') return openYearForm();
  if (action === 'edit-year') return openYearForm(yearId);
  if (action === 'add-subject') return openSubjectForm(yearId);
  if (action === 'edit-subject') return openSubjectForm(yearId, subjectId);
  if (action === 'open-subject') return openSubjectDetail(yearId, subjectId);
  if (action === 'change-tab') {
    const currentYear = $('#active-year-id')?.value;
    const currentSubject = $('#active-subject-id')?.value;
    editingSummaryId = null;
    return openSubjectDetail(currentYear, currentSubject, button.dataset.tab);
  }
  if (action === 'delete-year') {
    const year = getYear(yearId);
    if (!year) return;
    if (!window.confirm(`¿Eliminar “${year.name}” y todas sus materias, apuntes y archivos? Esta acción no se puede deshacer.`)) return;
    state.years = state.years.filter(item => item.id !== yearId);
    await saveState(); render(); showToast('Año eliminado.'); return;
  }
  if (action === 'delete-subject') {
    const year = getYear(yearId);
    const subject = getSubject(yearId, subjectId);
    if (!year || !subject) return;
    if (!window.confirm(`¿Eliminar la materia “${subject.name}” y todo su material guardado?`)) return;
    year.subjects = year.subjects.filter(item => item.id !== subjectId);
    closeModal(); await saveState(); render(); showToast('Materia eliminada.'); return;
  }
  if (action === 'save-notes') {
    const subject = getSubject($('#active-year-id').value, $('#active-subject-id').value);
    if (!subject) return;
    subject.notes = $('#subject-notes').value;
    await saveState(); showToast('Notas guardadas.'); return;
  }
  if (action === 'edit-summary') {
    editingSummaryId = button.dataset.summaryId;
    return openSubjectDetail($('#active-year-id').value, $('#active-subject-id').value, 'summaries');
  }
  if (action === 'cancel-summary') {
    editingSummaryId = null;
    return openSubjectDetail($('#active-year-id').value, $('#active-subject-id').value, 'summaries');
  }
  if (action === 'delete-summary') {
    const subject = getSubject($('#active-year-id').value, $('#active-subject-id').value);
    if (!subject || !window.confirm('¿Eliminar este resumen?')) return;
    subject.summaries = subject.summaries.filter(summary => summary.id !== button.dataset.summaryId);
    editingSummaryId = null;
    await saveState(); openSubjectDetail($('#active-year-id').value, $('#active-subject-id').value, 'summaries'); showToast('Resumen eliminado.'); return;
  }
  if (action === 'open-file' || action === 'download-file') {
    const file = locateFile(button.dataset.kind, button.dataset.fileId);
    openOrDownloadFile(file, action === 'download-file'); return;
  }
  if (action === 'delete-file') {
    const kind = button.dataset.kind;
    const { subject, key } = findFiles(kind);
    if (!subject || !key) return;
    if (!window.confirm('¿Eliminar este archivo?')) return;
    const fileId = button.dataset.fileId;
    const file = subject[key].find(item => item.id === fileId);
    if (file && objectUrls.has(file.id)) { URL.revokeObjectURL(objectUrls.get(file.id)); objectUrls.delete(file.id); }
    subject[key] = subject[key].filter(item => item.id !== fileId);
    const currentYearId = $('#active-year-id').value;
    const currentSubjectId = $('#active-subject-id').value;
    await saveState(); render(); openSubjectDetail(currentYearId, currentSubjectId, activeTab); showToast('Archivo eliminado.'); return;
  }
}

document.addEventListener('click', event => { handleClick(event); });

$('#modal-root').addEventListener('click', event => {
  if (event.target === $('#modal-root')) closeModal();
});

document.addEventListener('submit', async event => {
  const form = event.target;
  if (form.id === 'year-form') {
    event.preventDefault();
    const formData = new FormData(form);
    const name = String(formData.get('name') || '').trim();
    const yearId = String(formData.get('yearId') || '');
    if (!name) return;
    if (yearId) {
      const year = getYear(yearId);
      if (year) year.name = name;
    } else {
      state.years.push({ id: uid(), name, subjects: [] });
    }
    closeModal(); await saveState(); render(); showToast(yearId ? 'Año actualizado.' : 'Año creado.');
  }
  if (form.id === 'subject-form') {
    event.preventDefault();
    const formData = new FormData(form);
    const yearId = String(formData.get('yearId') || '');
    const subjectId = String(formData.get('subjectId') || '');
    const year = getYear(yearId);
    const name = String(formData.get('name') || '').trim();
    const code = String(formData.get('code') || '').trim();
    if (!year || !name) return;
    if (subjectId) {
      const subject = getSubject(yearId, subjectId);
      if (subject) { subject.name = name; subject.code = code; }
    } else {
      year.subjects.push({ id: uid(), name, code, status: 'pending', notes: '', materials: [], summaryFiles: [], summaries: [], images: [] });
    }
    closeModal(); await saveState(); render(); showToast(subjectId ? 'Materia actualizada.' : 'Materia agregada.');
  }
  if (form.id === 'summary-form') {
    event.preventDefault();
    const formData = new FormData(form);
    const title = String(formData.get('title') || '').trim();
    const body = String(formData.get('body') || '').trim();
    if (!title || !body) return;
    const subject = getSubject($('#active-year-id').value, $('#active-subject-id').value);
    if (!subject) return;
    subject.summaries ||= [];
    if (editingSummaryId) {
      const summary = subject.summaries.find(item => item.id === editingSummaryId);
      if (summary) { summary.title = title; summary.body = body; summary.updatedAt = new Date().toISOString(); }
    } else {
      subject.summaries.unshift({ id: uid(), title, body, createdAt: new Date().toISOString() });
    }
    editingSummaryId = null;
    await saveState();
    render();
    openSubjectDetail($('#active-year-id')?.value || findLastOpenedYear(), $('#active-subject-id')?.value || findLastOpenedSubject(), 'summaries');
    showToast('Resumen guardado.');
  }
});

// El modal se vuelve a dibujar al guardar un resumen; estas referencias mantienen su contexto.
let lastOpenedYearId = null;
let lastOpenedSubjectId = null;
function findLastOpenedYear() { return lastOpenedYearId; }
function findLastOpenedSubject() { return lastOpenedSubjectId; }
const originalOpenSubjectDetail = openSubjectDetail;
openSubjectDetail = function(yearId, subjectId, tab = 'materials') {
  lastOpenedYearId = yearId;
  lastOpenedSubjectId = subjectId;
  return originalOpenSubjectDetail(yearId, subjectId, tab);
};

document.addEventListener('change', async event => {
  if (event.target.id === 'subject-status') {
    const subject = getSubject($('#active-year-id')?.value, $('#active-subject-id')?.value);
    if (!subject) return;
    subject.status = ['pending', 'progress', 'approved'].includes(event.target.value) ? event.target.value : 'pending';
    await saveState(); render();
    const yearId = $('#active-year-id')?.value;
    const subjectId = $('#active-subject-id')?.value;
    openSubjectDetail(yearId, subjectId, activeTab);
    showToast('Estado de la materia actualizado.');
  }
  if (event.target.matches('[data-upload-kind]')) await addFiles(event.target);
  if (event.target.id === 'backup-import') {
    await importBackup(event.target.files?.[0]);
    event.target.value = '';
  }
});

$('#subject-search').addEventListener('input', render);
$('#add-year').addEventListener('click', () => openYearForm());
$('#backup-export').addEventListener('click', exportBackup);

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !$('#modal-root').hidden) closeModal();
});

async function init() {
  try {
    db = await openDatabase();
    const stored = await readStoredState();
    if (stored && Array.isArray(stored.years)) state = stored;
  } catch (error) {
    console.error(error);
    showToast('El guardado local no está disponible en este navegador.');
  }
  render();
}

init();
