/* The orbit: an age drawn as trips around the sun. The path wraps around the numerals and
   the planet sits where the person is between their last birthday and the next one. */
window.AC = window.AC || {};

AC.orbit = (function () {
  'use strict';

  var CX = 180, CY = 122, RX = 168, RY = 35, TILT = -13;
  var FRONT = 'M' + (CX - RX) + ' ' + CY + 'A' + RX + ' ' + RY + ' 0 0 0 ' + (CX + RX) + ' ' + CY;
  var BACK = 'M' + (CX + RX) + ' ' + CY + 'A' + RX + ' ' + RY + ' 0 0 0 ' + (CX - RX) + ' ' + CY;
  var uid = 0;

  /* Bangla numerals are wider and lose their shape sooner, so they are smaller with a finer gap. */
  function isBangla(text) { return /[\u09E6-\u09EF]/.test(text); }
  function gap(text) { return isBangla(text) ? 9 : 17; }
  function fontSize(text) { return (text.length > 2 ? 142 : 196) * (isBangla(text) ? 0.84 : 1); }

  /* progress 0-1: starts at the birthday mark on the left, comes round the front first. */
  function planet(p) {
    var a = Math.PI * (1 - 2 * p), s = Math.sin(a);
    return { x: CX + RX * Math.cos(a), y: CY + RY * s, front: s >= 0, r: 9 + 3 * s };
  }

  function markup(text, p) {
    var id = 'orb' + (++uid), size = fontSize(text), spin = 'transform="rotate(' + TILT + ' ' + CX + ' ' + CY + ')"';
    return '<svg viewBox="0 0 360 236" data-orbit>' +
      '<mask id="' + id + '" maskUnits="userSpaceOnUse" x="-20" y="-20" width="400" height="280">' +
        '<rect x="-20" y="-20" width="400" height="280" fill="#fff"/>' +
        '<g ' + spin + '><path d="' + FRONT + '" fill="none" stroke="#000" stroke-width="' + gap(text) + '"/><circle class="hole" r="0"/></g></mask>' +
      '<g ' + spin + '><path class="track" d="' + BACK + '"/><path class="trail back" pathLength="1" d="' + BACK + '"/></g>' +
      '<g mask="url(#' + id + ')"><text class="num" x="' + CX + '" y="' + (CY + size * 0.36) + '" font-size="' + size + '">' + text + '</text></g>' +
      '<g ' + spin + '><path class="track" d="' + FRONT + '"/><path class="trail front" pathLength="1" d="' + FRONT + '"/>' +
        '<circle class="mark" cx="' + (CX - RX) + '" cy="' + CY + '" r="5"/><circle class="planet"/></g></svg>';
  }

  function set(root, text, p) {
    var num = root.querySelector('.num'), pos = planet(p), size = fontSize(text);
    if (num.textContent !== text) {
      num.textContent = text; num.setAttribute('font-size', size); num.setAttribute('y', CY + size * 0.36);
    }
    var dot = root.querySelector('.planet'), hole = root.querySelector('.hole');
    dot.setAttribute('cx', pos.x); dot.setAttribute('cy', pos.y); dot.setAttribute('r', pos.r);
    hole.setAttribute('cx', pos.x); hole.setAttribute('cy', pos.y); hole.setAttribute('r', pos.r + (gap(text) < 17 ? 3 : pos.front ? 6 : 5));
    var f = Math.min(1, p * 2), b = Math.max(0, p * 2 - 1);
    root.querySelector('.front').style.strokeDasharray = f + ' 2';
    root.querySelector('.back').style.strokeDasharray = b + ' 2';
    root.querySelector('.back').style.opacity = b ? 1 : 0;
  }

  function mini(text, p) {
    var pos = planet(p);
    return '<svg class="mini" viewBox="0 0 360 236" aria-hidden="true"><g transform="rotate(' + TILT + ' ' + CX + ' ' + CY + ')">' +
      '<ellipse class="track" cx="' + CX + '" cy="' + CY + '" rx="' + RX + '" ry="98"/>' +
      '<circle class="planet" cx="' + pos.x + '" cy="' + (CY + (pos.y - CY) * 98 / RY) + '" r="22"/></g>' +
      '<text class="num" x="' + CX + '" y="' + (CY + (text.length > 2 ? 40 : 48)) + '" font-size="' + (text.length > 2 ? 108 : 132) + '">' + text + '</text></svg>';
  }

  /* Same drawing on a canvas, for the picture people share. */
  function draw(g, text, p, x, y, scale, colors) {
    var off = document.createElement('canvas'); off.width = 360 * scale; off.height = 236 * scale;
    var o = off.getContext('2d'), size = fontSize(text), pos = planet(p);
    function tilt(c) { c.translate(CX, CY); c.rotate(TILT * Math.PI / 180); c.translate(-CX, -CY); }
    function arc(c, from, to) { c.beginPath(); c.ellipse(CX, CY, RX, RY, 0, from, to, true); }
    o.scale(scale, scale);
    o.font = '800 ' + size + 'px "Mona Sans", "Anek Bangla Digits", sans-serif';
    if ('fontStretch' in o) { o.fontStretch = 'expanded'; }
    o.textAlign = 'center'; o.fillStyle = colors.ink; o.fillText(text, CX, CY + size * 0.36);
    o.save(); tilt(o); o.globalCompositeOperation = 'destination-out'; o.lineWidth = gap(text); arc(o, Math.PI, 0); o.stroke();
    o.beginPath(); o.arc(pos.x, pos.y, pos.r + (gap(text) < 17 ? 3 : 5), 0, 6.3); o.fill(); o.restore();

    g.save(); g.translate(x, y); g.scale(scale, scale);
    function line(from, to, color, alpha, w) { g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = w; arc(g, from, to); g.stroke(); g.globalAlpha = 1; }
    g.save(); tilt(g); line(0, -Math.PI, colors.ink, 0.35, 2.5); if (p > 0.5) { line(0, -Math.PI * (p * 2 - 1), colors.accent, 1, 5); } g.restore();
    g.drawImage(off, 0, 0, 360, 236);
    g.save(); tilt(g); line(Math.PI, 0, colors.ink, 0.35, 2.5); line(Math.PI, Math.PI * (1 - Math.min(1, p * 2)), colors.accent, 1, 5);
    g.fillStyle = colors.accent; g.beginPath(); g.arc(pos.x, pos.y, pos.r, 0, 6.3); g.fill(); g.restore();
    g.restore();
  }

  return { markup: markup, set: set, mini: mini, draw: draw };
})();
