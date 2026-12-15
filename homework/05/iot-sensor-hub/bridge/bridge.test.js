'use strict';
const assert = require('node:assert/strict');
const { parseLine } = require('./bridge');

assert.deepEqual(parseLine('{"temperature":27.0,"humidity":65.0}\r'), {
  device_id: 'arduino-dht11', temperature: 27, humidity: 65,
});
assert.equal(parseLine('# DHT11 siap'), null);
assert.equal(parseLine(''), null);
assert.equal(parseLine('garbage{{'), null);
assert.equal(parseLine('{"temperature":"abc","humidity":10}'), null);
assert.equal(parseLine('{"temperature":20,"humidity":150}'), null);
assert.equal(parseLine('null'), null);
console.log('bridge parseLine: semua tes lulus');
