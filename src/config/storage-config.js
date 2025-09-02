const FilesystemAdapter = require('../adapters/filesystem-adapter');
const S3Adapter = require('../adapters/s3-adapter');
const DatabaseAdapter = require('../adapters/database-adapter');
const FtpAdapter = require('../adapters/ftp-adapter');

function createStorageAdapter() {
    const backend = process.env.STORAGE_BACKEND;
    
    switch (backend) {
        case 'filesystem':
            return new FilesystemAdapter(process.env.FS_ROOT_PATH || './storage');
            
        case 's3':
            return new S3Adapter({
                endpoint: process.env.S3_ENDPOINT,
                bucket: process.env.S3_BUCKET,
                region: process.env.S3_REGION,
                accessKey: process.env.S3_ACCESS_KEY,
                secretKey: process.env.S3_SECRET_KEY
            });
            
        case 'database':
            return new DatabaseAdapter(process.env.DB_CONNECTION_STRING);
            
        case 'ftp':
            return new FtpAdapter({
                host: process.env.FTP_HOST,
                port: parseInt(process.env.FTP_PORT) || 21,
                user: process.env.FTP_USER,
                password: process.env.FTP_PASSWORD,
                rootPath: process.env.FTP_ROOT_PATH || '/uploads'
            });
            
        default:
            throw new Error(`Unsupported storage backend: ${backend}`);
    }
}

module.exports = { createStorageAdapter };