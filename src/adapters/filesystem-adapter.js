const fs = require('fs').promises;
const path = require('path');

class FilesystemAdapter {
    constructor(rootPath) {
        this.rootPath = rootPath;
        this.ensureRootExists();
    }
    
    async ensureRootExists() {
        try {
            await fs.mkdir(this.rootPath, { recursive: true });
        } catch (error) {
            console.error('Failed to create storage directory:', error);
        }
    }
    
    getFilePath(id) {
        const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '_');
        return path.join(this.rootPath, safeId);
    }
    
    async store(id, buffer) {
        const filePath = this.getFilePath(id);
        
        try {
            await fs.access(filePath);
            throw new Error('Blob with this ID already exists');
        } catch (error) {
            if (error.code !== 'ENOENT') {
                throw error;
            }
        }
        
        await fs.writeFile(filePath, buffer);
    }
    
    async retrieve(id) {
        const filePath = this.getFilePath(id);
        
        try {
            return await fs.readFile(filePath);
        } catch (error) {
            if (error.code === 'ENOENT') {
                throw new Error('Blob not found in storage');
            }
            throw error;
        }
    }
    
    async delete(id) {
        const filePath = this.getFilePath(id);
        
        try {
            await fs.unlink(filePath);
            return true;
        } catch (error) {
            if (error.code === 'ENOENT') {
                return false;
            }
            throw error;
        }
    }
}

module.exports = FilesystemAdapter;
