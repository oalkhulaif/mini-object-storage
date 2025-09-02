const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const DB_PATH = path.join(__dirname, '../../metadata.db');

class BlobModel {
    constructor() {
        this.db = new sqlite3.Database(DB_PATH);
    }
    
    async create(id, size, storageBackend) {
        return new Promise((resolve, reject) => {
            const query = `
                INSERT INTO blobs (id, size, storage_backend, created_at)
                VALUES (?, ?, ?, datetime('now'))
            `;
            
            this.db.run(query, [id, size, storageBackend], function(err) {
                if (err) {
                    if (err.message.includes('UNIQUE constraint failed')) {
                        reject(new Error('Blob with this ID already exists'));
                    } else {
                        reject(err);
                    }
                } else {
                    resolve({ id, size, storageBackend });
                }
            });
        });
    }
    
    async findById(id) {
        return new Promise((resolve, reject) => {
            const query = `
                SELECT id, size, storage_backend, created_at
                FROM blobs
                WHERE id = ?
            `;
            
            this.db.get(query, [id], (err, row) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(row || null);
                }
            });
        });
    }
    
    async delete(id) {
        return new Promise((resolve, reject) => {
            const query = 'DELETE FROM blobs WHERE id = ?';
            
            this.db.run(query, [id], function(err) {
                if (err) {
                    reject(err);
                } else {
                    resolve(this.changes > 0);
                }
            });
        });
    }
}

async function initializeDatabase() {
    return new Promise((resolve, reject) => {
        const db = new sqlite3.Database(DB_PATH);
        
        const createTableQuery = `
            CREATE TABLE IF NOT EXISTS blobs (
                id TEXT PRIMARY KEY,
                size INTEGER NOT NULL,
                storage_backend TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
        `;
        
        db.run(createTableQuery, (err) => {
            if (err) {
                reject(err);
            } else {
                db.close();
                resolve();
            }
        });
    });
}

module.exports = { BlobModel, initializeDatabase };