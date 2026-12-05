import { randomUUID } from "node:crypto";

export class BedrockConnection {
  constructor(socket, encryption) {
    this.socket = socket;
    this.encryption = encryption;
    this.pending = null;
    socket.on("message", (payload) => this.onMessage(payload));
    socket.on("close", () => this.finish(new Error("Minecraft disconnected.")));
  }

  onMessage(payload) {
    let packet;
    try {
      packet = JSON.parse(this.encryption.enabled ? this.encryption.decrypt(payload) : payload.toString("utf8"));
    } catch {
      this.socket.close(1007, "Invalid Bedrock response");
      return;
    }

    if (!this.pending || packet?.header?.requestId !== this.pending.id) return;

    const { header, body } = packet;
    if (header.messagePurpose === "error") {
      this.finish(new Error(body?.statusMessage ?? "Minecraft rejected the request."));
      return;
    }
    this.finish(null, body);
  }

  finish(error, response) {
    const pending = this.pending;
    if (!pending) return;
    this.pending = null;
    clearTimeout(pending.timer);
    if (error) pending.reject(error);
    else pending.resolve(response);
  }

  request(messagePurpose, body) {
    return new Promise((resolve, reject) => {
      const requestId = randomUUID();
      this.pending = {
        id: requestId,
        resolve,
        reject,
        timer: setTimeout(() => this.finish(new Error("Minecraft did not reply.")), 10000),
      };

      const payload = JSON.stringify({ header: { version: 1, requestId, messagePurpose }, body });
      this.socket.send(this.encryption.enabled ? this.encryption.encrypt(payload) : payload, (error) => {
        if (error && this.pending?.id === requestId) this.finish(error);
      });
    });
  }

  async connect() {
    const exchange = this.encryption.beginKeyExchange();
    const response = await this.request("ws:encrypt", {
      mode: "cfb8",
      publicKey: exchange.publicKey,
      salt: exchange.salt,
    });
    exchange.complete("cfb8", response.publicKey);
  }

  async sync(commandLine) {
    const response = await this.request("commandRequest", { commandLine, version: 42 });
    if (response?.statusCode !== 0) {
      throw new Error(response?.statusMessage ?? "Minecraft did not accept the weather report.");
    }
  }
}
