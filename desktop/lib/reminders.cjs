'use strict';

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function shouldRemind({
  enabled,
  now = new Date(),
  time = '20:00',
  lastSentDate = '',
  dueTotal = 0,
  newAllowance = 0
}) {
  if (!enabled) return false;
  if (!(Number(dueTotal) > 0 || Number(newAllowance) > 0)) return false;
  const match = /^(\d{2}):(\d{2})$/.exec(String(time || ''));
  if (!match) return false;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return false;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  if (nowMinutes < hours * 60 + minutes) return false;
  return localDateKey(now) !== lastSentDate;
}

module.exports = { shouldRemind, localDateKey };
