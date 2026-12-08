const dailyPayinSettlement = require('./daily-payin-settlement');

const timezone = 'Asia/Kolkata';
const runHour = 11;
const runMinute = 0;
let started = false;

function kolkataDateParts(date) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date).reduce((parts, item) => {
    if (item.type !== 'literal') parts[item.type] = Number(item.value);
    return parts;
  }, {});
}

function millisecondsUntilNextRun(now) {
  const parts = kolkataDateParts(now);
  let nextRun = Date.UTC(parts.year, parts.month - 1, parts.day, 5, 30);
  if (nextRun <= now.getTime()) nextRun += 24 * 60 * 60 * 1000;
  return nextRun - now.getTime();
}

async function runSettlement() {
  try {
    const result = await dailyPayinSettlement.run();
    if (!result.skipped) {
      console.info(`Daily payin settlement completed: ${result.settledCount} merchant/date group(s) credited.`);
    }
  } catch (error) {
    console.error('Daily payin settlement job failed:', error);
  }
}

function scheduleNextRun() {
  setTimeout(async () => {
    await runSettlement();
    scheduleNextRun();
  }, millisecondsUntilNextRun(new Date()));
}

exports.start = () => {
  if (started) return;
  started = true;
  const now = new Date();
  const parts = kolkataDateParts(now);
  if (parts.hour > runHour || (parts.hour === runHour && parts.minute >= runMinute)) {
    runSettlement().finally(scheduleNextRun);
  } else {
    scheduleNextRun();
  }
};
