const sqlite3 = require('sqlite3').verbose();
const path = require('path');

class DatabaseAdapter {
    constructor(connectionString) {
        // SQLite connection  
        this.dbPath = connectionString.replace('sqlite:', '') || path.join(__dirname, '../../blob_storage.db');
        this.initializeTable();
    }
    
    async initializeTable() {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(this.dbPath);
            
            const createTableQuery = `
                CREATE TABLE IF NOT EXISTS blob_storage (
                    id TEXT PRIMARY KEY,
                    data BLOB NOT NULL,
                    created_at TEXT DEFAULT (datetime('now'))
                )
            `;
            
            db.run(createTableQuery, (err) => {
                db.close();
                if (err) {
                    reject(err);
                } else {
                    resolve();
                }
            });
        });
    }
    
    async store(id, buffer) {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(this.dbPath);
            
            const query = 'INSERT INTO blob_storage (id, data) VALUES (?, ?)';
            
            db.run(query, [id, buffer], function(err) {
                db.close();
                if (err) {
                    if (err.message.includes('UNIQUE constraint failed')) {
                        reject(new Error('Blob with this ID already exists'));
                    } else {
                        reject(err);
                    }
                } else {
                    resolve();
                }
            });
        });
    }
    
    async retrieve(id) {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(this.dbPath);
            
            const query = 'SELECT data FROM blob_storage WHERE id = ?';
            
            db.get(query, [id], (err, row) => {
                db.close();
                if (err) {
                    reject(err);
                } else if (!row) {
                    reject(new Error('Blob not found in storage'));
                } else {
                    resolve(row.data);
                }
            });
        });
    }
    
    async delete(id) {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(this.dbPath);
            
            const query = 'DELETE FROM blob_storage WHERE id = ?';
            
            db.run(query, [id], function(err) {
                db.close();
                if (err) {
                    reject(err);
                } else {
                    resolve(this.changes > 0);
                }
            });
        });
    }
}

module.exports = DatabaseAdapter;