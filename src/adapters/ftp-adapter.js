const FTP = require("ftp");

class FtpAdapter {
  constructor(config) {
    this.config = {
      host: config.host,
      port: config.port || 21,
      user: config.user,
      password: config.password,
      // Add connection settings for better reliability
      connTimeout: 10000, // 10 seconds connection timeout
      pasvTimeout: 10000, // 10 seconds passive mode timeout
      keepalive: 10000, // Keep connection alive for 10 seconds
    };
    this.rootPath = config.rootPath || "/";

    console.log("FTP Adapter initialized:", {
      host: this.config.host,
      port: this.config.port,
      user: this.config.user,
      rootPath: this.rootPath,
    });
  }

  async createConnection() {
    return new Promise((resolve, reject) => {
      const client = new FTP();

      // Set up error handling
      client.on("ready", () => {
        console.log("FTP connection established");
        resolve(client);
      });

      client.on("error", (err) => {
        console.error("FTP connection error:", err);
        reject(err);
      });

      client.on("close", (hadError) => {
        if (hadError) {
          console.log("FTP connection closed due to error");
        } else {
          console.log("FTP connection closed normally");
        }
      });

      // Add connection timeout
      const timeout = setTimeout(() => {
        client.destroy();
        reject(new Error("FTP connection timeout"));
      }, this.config.connTimeout);

      client.on("ready", () => {
        clearTimeout(timeout);
      });

      try {
        console.log(
          `Connecting to FTP server: ${this.config.host}:${this.config.port}`
        );
        client.connect(this.config);
      } catch (error) {
        clearTimeout(timeout);
        reject(error);
      }
    });
  }

  getRemotePath(id) {
    const safeId = id.replace(/[^a-zA-Z0-9_-]/g, "_");
    return `${this.rootPath}/${safeId}`.replace(/\/+/g, "/");
  }

  async store(id, buffer) {
    let client;
    try {
      client = await this.createConnection();
      const remotePath = this.getRemotePath(id);

      console.log(
        `Storing blob: ${id} to ${remotePath}, size: ${buffer.length}`
      );

      return new Promise((resolve, reject) => {
        // Skip the existence check for now to avoid issues
        // Just try to upload directly
        client.put(buffer, remotePath, (err) => {
          if (err) {
            console.error(`FTP upload failed for ${id}:`, err);
            reject(new Error(`FTP upload failed: ${err.message}`));
          } else {
            console.log(`Successfully uploaded: ${id}`);
            resolve();
          }
        });
      });
    } catch (error) {
      console.error(`FTP storage failed for ${id}:`, error);
      throw error;
    } finally {
      if (client) {
        client.end();
      }
    }
  }

  async retrieve(id) {
    let client;
    try {
      client = await this.createConnection();
      const remotePath = this.getRemotePath(id);

      console.log(`Retrieving blob: ${id} from ${remotePath}`);

      return new Promise((resolve, reject) => {
        client.get(remotePath, (err, stream) => {
          if (err) {
            console.error(`FTP retrieval failed for ${id}:`, err);
            reject(new Error("Blob not found in storage"));
            return;
          }

          const chunks = [];

          stream.on("data", (chunk) => {
            chunks.push(chunk);
          });

          stream.on("end", () => {
            console.log(`Successfully retrieved: ${id}`);
            resolve(Buffer.concat(chunks));
          });

          stream.on("error", (streamErr) => {
            console.error(`Stream error for ${id}:`, streamErr);
            reject(streamErr);
          });
        });
      });
    } catch (error) {
      console.error(`FTP retrieval failed for ${id}:`, error);
      throw error;
    } finally {
      if (client) {
        client.end();
      }
    }
  }

  async delete(id) {
    let client;
    try {
      client = await this.createConnection();
      const remotePath = this.getRemotePath(id);

      console.log(`Deleting blob: ${id} from ${remotePath}`);

      return new Promise((resolve, reject) => {
        client.delete(remotePath, (err) => {
          if (err) {
            console.log(`File ${id} not found for deletion (this is okay)`);
            resolve(false); // File didn't exist
          } else {
            console.log(`Successfully deleted: ${id}`);
            resolve(true);
          }
        });
      });
    } catch (error) {
      console.error(`FTP deletion failed for ${id}:`, error);
      if (error.message.includes("not found")) {
        return false;
      }
      throw error;
    } finally {
      if (client) {
        client.end();
      }
    }
  }
}

module.exports = FtpAdapter;
