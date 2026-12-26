import { EventEmitter } from "node:events";
import { EventsEnum } from "../enum/events.enum.js";

export const emailEvent = new EventEmitter();

emailEvent.on(EventsEnum.SEND_EMAIL, async (fn) => {
  try {
    await fn();
  } catch (error) {
    console.error(`Failed to send email`, error);
  }
});
