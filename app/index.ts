import clock from "clock";
import document from "document";
import { battery } from "power";

const format2Digit = (value: number): string => {
  if (value < 10) {
    return "0" + value.toString();
  }
  return value.toString();
};

const dayOfWeekToText = (value: number): string => {
  switch (value) {
    case 0:
      return "Dimanĉo";
    case 1:
      return "Lundo";
    case 2:
      return "Mardo";
    case 3:
      return "Merkredo";
    case 4:
      return "Ĵaŭdo";
    case 5:
      return "Vendredo";
    case 6:
      return "Sabato";
  }
};

const yearElement = document.getElementById("year");
const monthElement = document.getElementById("month");
const dayElement = document.getElementById("day");
const hoursElement = document.getElementById("hours");
const minutesElement = document.getElementById("minutes");
const secondsElement = document.getElementById("seconds");
const dayOfWeekElement = document.getElementById("dayOfWeek");
const batteryElement = document.getElementById("battery") as GraphicsElement;
const lifeDateElement = document.getElementById("lifeDate");
const lifeYearElement = document.getElementById("lifeYear");

clock.granularity = "seconds";
clock.addEventListener("tick", (evt) => {
  const today = evt.date;
  yearElement.text = today.getFullYear().toString();
  monthElement.text = format2Digit(today.getMonth() + 1);
  dayElement.text = format2Digit(today.getDate());
  hoursElement.text = format2Digit(today.getHours());
  minutesElement.text = format2Digit(today.getMinutes());
  secondsElement.text = format2Digit(today.getSeconds());
  dayOfWeekElement.text = dayOfWeekToText(today.getDay());
  batteryElement.y = 52 + (100 - battery.chargeLevel) * 246 / 100;
  batteryElement.height = battery.chargeLevel * 246 / 100;
  const lifeDate = ((today.getTime() - new Date(1998, 10 - 1, 28).getTime()))/(1000*60*60*24);
  lifeDateElement.text = Math.floor(lifeDate).toString();
  lifeYearElement.text = (Math.floor(lifeDate / 365.2425 * 100) / 100).toString();
});
