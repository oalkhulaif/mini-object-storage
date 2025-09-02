const express = require('express');
const Joi = require('joi');
const { BlobModel } = require('../models/blob');

const router = express.Router();

const createBlobSchema = Joi.object({
    id: Joi.string().required(),
    data: Joi.string().base64().required()
});

function decodeBase64(base64String) {
    try {
        return Buffer.from(base64String, 'base64');
    } catch (error) {
        throw new Error('Invalid base64 data');
    }
}

router.post('/', async (req, res) => {
    try {
        const { error, value } = createBlobSchema.validate(req.body);
        if (error) {
            return res.status(400).json({ error: error.details[0].message });
        }
        
        const { id, data } = value;
        
        let buffer;
        try {
            buffer = decodeBase64(data);
        } catch (error) {
            return res.status(400).json({ error: 'Invalid base64 data' });
        }
        
        const blobModel = new BlobModel();
        const storageAdapter = req.app.locals.storageAdapter;
        
        try {
            await storageAdapter.store(id, buffer);
            
            await blobModel.create(id, buffer.length, process.env.STORAGE_BACKEND);
            
            res.status(201).json({
                id,
                message: 'Blob stored successfully'
            });
        } catch (error) {
            if (error.message.includes('already exists')) {
                res.status(409).json({ error: error.message });
            } else {
                console.error('Storage error:', error);
                res.status(500).json({ error: 'Failed to store blob' });
            }
        }
    } catch (error) {
        console.error('Error storing blob:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        
        const blobModel = new BlobModel();
        const storageAdapter = req.app.locals.storageAdapter;
        
        const blobMetadata = await blobModel.findById(id);
        if (!blobMetadata) {
            return res.status(404).json({ error: 'Blob not found' });
        }
        
        try {
            // Retrieve data from storage backend
            const buffer = await storageAdapter.retrieve(id);
            const base64Data = buffer.toString('base64');
            
            res.json({
                id: blobMetadata.id,
                data: base64Data,
                size: blobMetadata.size.toString(),
                created_at: new Date(blobMetadata.created_at).toISOString()
            });
        } catch (error) {
            console.error('Retrieval error:', error);
            res.status(500).json({ error: 'Failed to retrieve blob' });
        }
    } catch (error) {
        console.error('Error retrieving blob:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;
