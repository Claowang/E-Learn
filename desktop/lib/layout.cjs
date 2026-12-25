'use strict';

function fitSize(spec, workArea, margin = 16) {
  const minWidth = spec.minWidth || 360;
  const minHeight = spec.minHeight || 240;
  const maxWidth = Math.max(1, workArea.width - margin);
  const maxHeight = Math.max(1, workArea.height - margin);
  return {
    width: Math.min(Math.max(spec.width, minWidth), maxWidth),
    height: Math.min(Math.max(spec.height, minHeight), maxHeight)
  };
}

function topCenter(workArea, width, height, top = 24) {
  const x = workArea.x + Math.max(0, Math.floor((workArea.width - width) / 2));
  const y = workArea.y + Math.min(top, Math.max(0, workArea.height - height));
  return { x, y };
}

module.exports = { fitSize, topCenter };
