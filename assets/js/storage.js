/**
 * IndexedDB Storage System for XLIFF Editor
 * Handles projects and translations persistence
 */

const DB_NAME = 'xliff-editor-db';
const DB_VERSION = 1;

let db = null;

/**
 * Initialize the database connection
 * @returns {Promise<IDBDatabase>}
 */
export async function initDB() {
    return new Promise((resolve, reject) => {
        if (db) {
            resolve(db);
            return;
        }

        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
            db = request.result;
            resolve(db);
        };

        request.onupgradeneeded = (event) => {
            const database = event.target.result;

            // Projects store
            if (!database.objectStoreNames.contains('projects')) {
                const projectStore = database.createObjectStore('projects', { keyPath: 'id' });
                projectStore.createIndex('name', 'name', { unique: false });
                projectStore.createIndex('updatedAt', 'updatedAt', { unique: false });
            }

            // Translations store
            if (!database.objectStoreNames.contains('translations')) {
                const translationStore = database.createObjectStore('translations', { keyPath: 'id' });
                translationStore.createIndex('projectId', 'projectId', { unique: false });
                translationStore.createIndex('filename', 'filename', { unique: false });
                translationStore.createIndex('updatedAt', 'updatedAt', { unique: false });
            }
        };
    });
}

/**
 * Generate a unique ID
 * @returns {string}
 */
function generateId() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

// ==================== PROJECTS ====================

/**
 * Create a new project
 * @param {string} name - Project name
 * @returns {Promise<Object>} Created project
 */
export async function createProject(name) {
    const database = await initDB();
    const project = {
        id: generateId(),
        name: name.trim(),
        createdAt: Date.now(),
        updatedAt: Date.now()
    };

    return new Promise((resolve, reject) => {
        const transaction = database.transaction(['projects'], 'readwrite');
        const store = transaction.objectStore('projects');
        const request = store.add(project);

        request.onsuccess = () => resolve(project);
        request.onerror = () => reject(request.error);
    });
}

/**
 * Get all projects
 * @returns {Promise<Array>} List of projects
 */
export async function getAllProjects() {
    const database = await initDB();

    return new Promise((resolve, reject) => {
        const transaction = database.transaction(['projects'], 'readonly');
        const store = transaction.objectStore('projects');
        const request = store.getAll();

        request.onsuccess = () => resolve(request.result || []);
        request.onerror = () => reject(request.error);
    });
}

/**
 * Get a project by ID
 * @param {string} id - Project ID
 * @returns {Promise<Object|null>}
 */
export async function getProject(id) {
    const database = await initDB();

    return new Promise((resolve, reject) => {
        const transaction = database.transaction(['projects'], 'readonly');
        const store = transaction.objectStore('projects');
        const request = store.get(id);

        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => reject(request.error);
    });
}

/**
 * Update a project
 * @param {Object} project - Project with updated fields
 * @returns {Promise<Object>}
 */
export async function updateProject(project) {
    const database = await initDB();
    project.updatedAt = Date.now();

    return new Promise((resolve, reject) => {
        const transaction = database.transaction(['projects'], 'readwrite');
        const store = transaction.objectStore('projects');
        const request = store.put(project);

        request.onsuccess = () => resolve(project);
        request.onerror = () => reject(request.error);
    });
}

/**
 * Delete a project and all its translations
 * @param {string} id - Project ID
 * @returns {Promise<void>}
 */
export async function deleteProject(id) {
    const database = await initDB();

    // First delete all translations for this project
    const translations = await getTranslationsByProject(id);
    for (const translation of translations) {
        await deleteTranslation(translation.id);
    }

    // Then delete the project
    return new Promise((resolve, reject) => {
        const transaction = database.transaction(['projects'], 'readwrite');
        const store = transaction.objectStore('projects');
        const request = store.delete(id);

        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
}

// ==================== TRANSLATIONS ====================

/**
 * Create a new translation entry
 * @param {Object} data - Translation data
 * @returns {Promise<Object>} Created translation
 */
export async function createTranslation(data) {
    const database = await initDB();
    const translation = {
        id: generateId(),
        projectId: data.projectId,
        filename: data.filename,
        xliffVersion: data.xliffVersion,
        xliffContent: data.xliffContent,
        units: data.units || [],
        createdAt: Date.now(),
        updatedAt: Date.now()
    };

    return new Promise((resolve, reject) => {
        const transaction = database.transaction(['translations'], 'readwrite');
        const store = transaction.objectStore('translations');
        const request = store.add(translation);

        request.onsuccess = () => resolve(translation);
        request.onerror = () => reject(request.error);
    });
}

/**
 * Get all translations for a project
 * @param {string} projectId - Project ID
 * @returns {Promise<Array>} List of translations
 */
export async function getTranslationsByProject(projectId) {
    const database = await initDB();

    return new Promise((resolve, reject) => {
        const transaction = database.transaction(['translations'], 'readonly');
        const store = transaction.objectStore('translations');
        const index = store.index('projectId');
        const request = index.getAll(projectId);

        request.onsuccess = () => resolve(request.result || []);
        request.onerror = () => reject(request.error);
    });
}

/**
 * Get a translation by ID
 * @param {string} id - Translation ID
 * @returns {Promise<Object|null>}
 */
export async function getTranslation(id) {
    const database = await initDB();

    return new Promise((resolve, reject) => {
        const transaction = database.transaction(['translations'], 'readonly');
        const store = transaction.objectStore('translations');
        const request = store.get(id);

        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => reject(request.error);
    });
}

/**
 * Update a translation
 * @param {Object} translation - Translation with updated fields
 * @returns {Promise<Object>}
 */
export async function updateTranslation(translation) {
    const database = await initDB();
    translation.updatedAt = Date.now();

    return new Promise((resolve, reject) => {
        const transaction = database.transaction(['translations'], 'readwrite');
        const store = transaction.objectStore('translations');
        const request = store.put(translation);

        request.onsuccess = () => resolve(translation);
        request.onerror = () => reject(request.error);
    });
}

/**
 * Delete a translation
 * @param {string} id - Translation ID
 * @returns {Promise<void>}
 */
export async function deleteTranslation(id) {
    const database = await initDB();

    return new Promise((resolve, reject) => {
        const transaction = database.transaction(['translations'], 'readwrite');
        const store = transaction.objectStore('translations');
        const request = store.delete(id);

        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
}

/**
 * Get translation by filename and project
 * @param {string} projectId - Project ID
 * @param {string} filename - Filename
 * @returns {Promise<Object|null>}
 */
export async function getTranslationByFilename(projectId, filename) {
    const translations = await getTranslationsByProject(projectId);
    return translations.find(t => t.filename === filename) || null;
}

// ==================== UTILITY ====================

/**
 * Get the current project ID from localStorage
 * @returns {string|null}
 */
export function getCurrentProjectId() {
    return localStorage.getItem('xliff_current_project');
}

/**
 * Set the current project ID in localStorage
 * @param {string} projectId - Project ID
 */
export function setCurrentProjectId(projectId) {
    localStorage.setItem('xliff_current_project', projectId);
}

/**
 * Clear the current project
 */
export function clearCurrentProject() {
    localStorage.removeItem('xliff_current_project');
}

/**
 * Get statistics for a project
 * @param {string} projectId - Project ID
 * @returns {Promise<Object>} Stats
 */
export async function getProjectStats(projectId) {
    const translations = await getTranslationsByProject(projectId);
    
    let totalUnits = 0;
    let translatedUnits = 0;

    for (const translation of translations) {
        if (translation.units) {
            totalUnits += translation.units.length;
            translatedUnits += translation.units.filter(u => u.target && u.target.trim()).length;
        }
    }

    return {
        translationCount: translations.length,
        totalUnits,
        translatedUnits,
        progress: totalUnits > 0 ? Math.round((translatedUnits / totalUnits) * 100) : 0
    };
}