const crypto = require("crypto");
const https = require("https");
const http = require("http");
const { URL } = require("url");

class S3Adapter {
  constructor(config) {
    this.endpoint = config.endpoint;
    this.bucket = config.bucket;
    this.region = config.region;
    this.accessKey = config.accessKey;
    this.secretKey = config.secretKey;
  }

  createSignatureV4(method, path, headers, payload) {
    const now = new Date();
    const dateStamp = now.toISOString().slice(0, 10).replace(/-/g, "");
    const timeStamp = now.toISOString().slice(0, 19).replace(/[-:]/g, "") + "Z";

    // Add required headers
    headers["x-amz-date"] = timeStamp;
    headers["x-amz-content-sha256"] = crypto
      .createHash("sha256")
      .update(payload)
      .digest("hex");

    // Create canonical request
    const canonicalHeaders = Object.keys(headers)
      .sort()
      .map((key) => `${key.toLowerCase()}:${headers[key]}\n`)
      .join("");

    const signedHeaders = Object.keys(headers)
      .sort()
      .map((key) => key.toLowerCase())
      .join(";");

    const canonicalRequest = `${method}\n${path}\n\n${canonicalHeaders}\n${signedHeaders}\n${headers["x-amz-content-sha256"]}`;

    // Create string to sign
    const algorithm = "AWS4-HMAC-SHA256";
    const credentialScope = `${dateStamp}/${this.region}/s3/aws4_request`;
    const canonicalRequestHash = crypto
      .createHash("sha256")
      .update(canonicalRequest)
      .digest("hex");

    const stringToSign = `${algorithm}\n${timeStamp}\n${credentialScope}\n${canonicalRequestHash}`;

    // Calculate signature
    const kDate = crypto
      .createHmac("sha256", `AWS4${this.secretKey}`)
      .update(dateStamp)
      .digest();
    const kRegion = crypto
      .createHmac("sha256", kDate)
      .update(this.region)
      .digest();
    const kService = crypto.createHmac("sha256", kRegion).update("s3").digest();
    const kSigning = crypto
      .createHmac("sha256", kService)
      .update("aws4_request")
      .digest();
    const signature = crypto
      .createHmac("sha256", kSigning)
      .update(stringToSign)
      .digest("hex");

    // Create authorization header
    headers[
      "authorization"
    ] = `${algorithm} Credential=${this.accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    return headers;
  }

  async makeRequest(method, key, body = Buffer.alloc(0)) {
    const url = new URL(this.endpoint);
    const path = `/${this.bucket}/${key}`;

    const headers = {
      host: url.hostname + (url.port ? `:${url.port}` : ""),
      "content-length": body.length.toString(),
    };

    if (method === "PUT") {
      headers["content-type"] = "application/octet-stream";
    }

    // Create AWS signature
    this.createSignatureV4(method, path, headers, body);

    console.log(`Making ${method} request to: ${url.hostname}${path}`);

    return new Promise((resolve, reject) => {
      const client = url.protocol === "https:" ? https : http;

      const options = {
        hostname: url.hostname,
        port: url.port || (url.protocol === "https:" ? 443 : 80),
        path: path,
        method: method,
        headers: headers,
      };

      const req = client.request(options, (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));

        res.on("end", () => {
          const responseBody = Buffer.concat(chunks);
          console.log(`Response: ${res.statusCode}`);

          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(responseBody);
          } else {
            const errorText = responseBody.toString();
            console.error(`Error response: ${errorText}`);
            reject(
              new Error(`S3 request failed: ${res.statusCode} ${errorText}`)
            );
          }
        });
      });

      req.on("error", (err) => {
        console.error("Request error:", err);
        reject(err);
      });

      if (body.length > 0) {
        req.write(body);
      }
      req.end();
    });
  }

  async store(id, buffer) {
    try {
      console.log(`Storing blob: ${id}, size: ${buffer.length}`);

      try {
        await this.makeRequest("HEAD", id);
        throw new Error("Blob with this ID already exists");
      } catch (error) {
        if (!error.message.includes("404")) {
          throw error;
        }
      }

      await this.makeRequest("PUT", id, buffer);
      console.log(`Successfully stored blob: ${id}`);
    } catch (error) {
      console.error(`S3 storage failed for ${id}:`, error);
      throw error;
    }
  }

  async retrieve(id) {
    try {
      console.log(`Retrieving blob: ${id}`);
      const result = await this.makeRequest("GET", id);
      console.log(`Successfully retrieved blob: ${id}`);
      return result;
    } catch (error) {
      console.error(`S3 retrieval failed for ${id}:`, error);
      if (error.message.includes("404")) {
        throw new Error("Blob not found in storage");
      }
      throw new Error(`S3 retrieval failed: ${error.message}`);
    }
  }

  async delete(id) {
    try {
      console.log(`Deleting blob: ${id}`);
      await this.makeRequest("DELETE", id);
      console.log(`Successfully deleted blob: ${id}`);
      return true;
    } catch (error) {
      console.error(`S3 deletion failed for ${id}:`, error);
      if (error.message.includes("404")) {
        return false;
      }
      throw error;
    }
  }
}

module.exports = S3Adapter;
