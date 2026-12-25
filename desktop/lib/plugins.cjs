'use strict';

const fs = require('node:fs');
const path = require('node:path');

function validatePlugin(plugin, file) {
  if (!plugin || typeof plugin !== 'object') {
    throw new Error(`Plugin ${file} does not export an object`);
  }
  if (typeof plugin.id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(plugin.id)) {
    throw new Error(`Plugin ${file} has an invalid id`);
  }
  if (typeof plugin.name !== 'string' || !plugin.name) {
    throw new Error(`Plugin ${plugin.id} has no name`);
  }
  if (!plugin.surfaces || typeof plugin.surfaces !== 'object') {
    throw new Error(`Plugin ${plugin.id} has no surfaces`);
  }
  if (plugin.service && (typeof plugin.service.entry !== 'string' || !plugin.service.entry)) {
    throw new Error(`Plugin ${plugin.id} has an invalid service.entry`);
  }
}

function loadPlugins(pluginsDir) {
  if (!fs.existsSync(pluginsDir)) return [];
  const plugins = [];
  const seen = new Set();
  for (const entry of fs.readdirSync(pluginsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const file = path.join(pluginsDir, entry.name, 'plugin.cjs');
    if (!fs.existsSync(file)) continue;
    delete require.cache[require.resolve(file)];
    const plugin = require(file);
    validatePlugin(plugin, file);
    if (seen.has(plugin.id)) {
      throw new Error(`Duplicate plugin id: ${plugin.id}`);
    }
    seen.add(plugin.id);
    plugins.push({ ...plugin, file });
  }
  plugins.sort((a, b) => a.id.localeCompare(b.id));
  return plugins;
}

function commandId(pluginId, commandName) {
  return `${pluginId}:${commandName}`;
}

module.exports = { loadPlugins, commandId };
