#!/usr/bin/env node
'use strict';

/**
 * Deterministic, scenario-agnostic Murdoku Solver & Rule Checker.
 *
 * Works with any N×N Murdoku puzzle (HTML or JSON) and any swappable element set
 * defining walkable (blocked: false) vs. blocked (blocked: true) elements.
 *
 * CLI usage:
 *   node murdoku-checker.js --input index.html --elements elements-hvv.json [--strict] [--json]
 *
 * Library usage:
 *   const { loadElementSet, checkPuzzle, checkPuzzles } = require('./murdoku-checker');
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const BANNED_WALL_RE = /nordwand|südwand|ostwand|westwand|außenwand|reihe von der|spalte von der|in einer ecke/i;

function escapeRe(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripHtml(str) {
  return String(str || '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

// =========================================================================
// 1. SWAPPABLE ELEMENT SET LOADER
// =========================================================================
function normalizeElementSet(raw) {
  const elements = {};
  if (raw && raw.elements && typeof raw.elements === 'object') {
    for (const [type, def] of Object.entries(raw.elements)) {
      if (typeof def === 'boolean') {
        elements[type] = { blocked: def, aliases: [type] };
      } else {
        elements[type] = {
          blocked: Boolean(def.blocked),
          aliases: Array.isArray(def.aliases) && def.aliases.length ? def.aliases : [def.name || type],
        };
      }
    }
  } else if (raw && (Array.isArray(raw.walkable) || Array.isArray(raw.blocked))) {
    // Shorthand format: { walkable: ["bank", ...], blocked: ["tisch", ...] }
    for (const t of raw.walkable || []) elements[t] = { blocked: false, aliases: [t] };
    for (const t of raw.blocked || []) elements[t] = { blocked: true, aliases: [t] };
  } else {
    throw new Error('Ungültiges Elemente-Set: erwartet { elements: {...} } oder { walkable: [...], blocked: [...] }.');
  }

  // Deterministic alias -> sorted unique type[] lookup (longest alias first for regex matching)
  const aliasToTypes = new Map();
  for (const [type, def] of Object.entries(elements)) {
    const names = new Set([type, ...def.aliases]);
    for (const alias of names) {
      const key = alias.toLowerCase();
      if (!aliasToTypes.has(key)) aliasToTypes.set(key, []);
      if (!aliasToTypes.get(key).includes(type)) aliasToTypes.get(key).push(type);
    }
  }
  for (const types of aliasToTypes.values()) types.sort();

  const sortedAliases = [...aliasToTypes.keys()].sort((a, b) => b.length - a.length || a.localeCompare(b, 'de'));
  return { name: raw.name || 'Custom', elements, aliasToTypes, sortedAliases };
}

function loadElementSet(filePath) {
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  return normalizeElementSet(raw);
}

// =========================================================================
// 2. INPUT LOADER (JSON OR SINGLE-FILE HTML)
// =========================================================================
function loadPuzzles(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  if (filePath.endsWith('.json')) {
    const parsed = JSON.parse(raw);
    const puzzles = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.puzzles) ? parsed.puzzles : [parsed]);
    return { puzzles, objectInfo: null, syntaxOk: true };
  }

  // HTML extraction (e.g. single-file Murdoku app)
  const styleMatch = raw.match(/<style>([\s\S]*?)<\/style>/);
  if (styleMatch) {
    const css = styleMatch[1];
    const open = (css.match(/\{/g) || []).length;
    const close = (css.match(/\}/g) || []).length;
    if (open !== close) throw new Error(`CSS-Klammerfehler in ${filePath}: ${open} '{' vs ${close} '}'`);
  }
  const scriptMatch = raw.match(/<script>([\s\S]*?)<\/script>/);
  if (!scriptMatch) throw new Error(`Kein <script>-Block in ${filePath} gefunden.`);
  const scriptSrc = scriptMatch[1];
  new vm.Script(scriptSrc); // Deterministic syntax check of the entire script

  const cutIdx = scriptSrc.indexOf('const PUZZLES = [');
  if (cutIdx === -1) throw new Error(`'const PUZZLES = [' in ${filePath} nicht gefunden.`);
  // Find matching closing bracket of PUZZLES array deterministically
  let depth = 0, inStr = null, esc = false, endIdx = -1;
  for (let i = scriptSrc.indexOf('[', cutIdx); i < scriptSrc.length; i++) {
    const ch = scriptSrc[i];
    if (inStr) {
      if (esc) { esc = false; continue; }
      if (ch === '\\') { esc = true; continue; }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') { inStr = ch; continue; }
    if (ch === '[') depth++;
    else if (ch === ']') { depth--; if (depth === 0) { endIdx = i + 1; break; } }
  }
  if (endIdx === -1) throw new Error('Ende des PUZZLES-Arrays nicht gefunden.');

  let objSrc = '';
  const objIdx = scriptSrc.indexOf('const OBJECT_INFO = {');
  if (objIdx !== -1) {
    const objEnd = scriptSrc.indexOf('};', objIdx);
    if (objEnd !== -1) objSrc = scriptSrc.slice(objIdx, objEnd + 2) + '\nthis.OBJECT_INFO = OBJECT_INFO;\n';
  }

  const sb = {};
  vm.runInNewContext(objSrc + scriptSrc.slice(cutIdx, endIdx) + ';\nthis.PUZZLES = PUZZLES;', sb);
  return {
    puzzles: JSON.parse(JSON.stringify(sb.PUZZLES)),
    objectInfo: sb.OBJECT_INFO ? JSON.parse(JSON.stringify(sb.OBJECT_INFO)) : null,
    syntaxOk: true,
  };
}

// =========================================================================
// 3. GRID & NEIGHBORHOOD HELPERS (STRICT MURDOKU WALL RULES)
// =========================================================================
function createBoardContext(puzzle, elementSet, sameRoomOnly = true) {
  const N = puzzle.roomRows.length;
  const objMap = new Map();
  for (const o of puzzle.objects || []) {
    objMap.set(`${o.r},${o.c}`, o);
  }
  const doorPairs = new Set();
  for (const d of puzzle.doors || []) {
    if (Array.isArray(d) && d.length === 2) {
      const k1 = `${d[0][0]},${d[0][1]}|${d[1][0]},${d[1][1]}`;
      const k2 = `${d[1][0]},${d[1][1]}|${d[0][0]},${d[0][1]}`;
      doorPairs.add(k1);
      doorPairs.add(k2);
    }
  }

  const room = ([r, c]) => puzzle.roomRows[r][c];
  const isBlocked = ([r, c]) => {
    const o = objMap.get(`${r},${c}`);
    if (!o) return false;
    const def = elementSet.elements[o.type];
    return def ? def.blocked : Boolean(o.blocked);
  };
  const onTypes = ([r, c], types) => {
    const o = objMap.get(`${r},${c}`);
    return Boolean(o && types.includes(o.type));
  };
  const ortho = ([r, c]) => {
    const out = [];
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nr >= N || nc < 0 || nc >= N) continue;
      if (!sameRoomOnly || puzzle.roomRows[nr][nc] === puzzle.roomRows[r][c]) {
        out.push([nr, nc]);
      }
    }
    return out;
  };
  const adjTypes = (pos, types) => ortho(pos).some((n) => onTypes(n, types));
  const adjPos = (p1, p2) => ortho(p1).some(([nr, nc]) => nr === p2[0] && nc === p2[1]);
  const adjDoor = ([r, c]) => {
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const nr = r + dr, nc = c + dc;
      if (doorPairs.has(`${r},${c}|${nr},${nc}`)) return true;
    }
    return false;
  };

  // Deterministic row-major list of all walkable cells
  const freeCells = [];
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (!isBlocked([r, c])) freeCells.push([r, c]);
    }
  }

  return { N, objMap, room, isBlocked, onTypes, ortho, adjTypes, adjPos, adjDoor, freeCells };
}

// =========================================================================
// 4. DETERMINISTIC CLUE COMPILER (STRUCTURED OR GERMAN NATURAL LANGUAGE)
// =========================================================================
function compileStructuredConstraint(personId, spec, elementSet) {
  const resolveTypes = (t) => {
    if (Array.isArray(t)) return t;
    if (elementSet.elements[t]) return [t];
    return elementSet.aliasToTypes.get(String(t).toLowerCase()) || [t];
  };
  switch (spec.type) {
    case 'room':
      return { id: personId, category: 'room', subType: 'room', kind: 'unary', label: `in ${spec.room}`, u: (pos, h) => h.room(pos) === spec.room };
    case 'neg_room':
      return { id: personId, category: 'room', subType: 'neg_room', kind: 'unary', label: `!in ${spec.room}`, u: (pos, h) => h.room(pos) !== spec.room };
    case 'on_obj': {
      const types = resolveTypes(spec.element);
      return { id: personId, category: 'furniture', subType: 'on_obj', kind: 'unary', label: `on ${types.join('/')}`, types, u: (pos, h) => h.onTypes(pos, types) };
    }
    case 'neg_on_obj': {
      const types = resolveTypes(spec.element);
      return { id: personId, category: 'furniture', subType: 'neg_on_obj', kind: 'unary', label: `!on ${types.join('/')}`, types, u: (pos, h) => !h.onTypes(pos, types) };
    }
    case 'adj_obj': {
      const types = resolveTypes(spec.element);
      return { id: personId, category: 'adj_obj', subType: 'adj_obj', kind: 'unary', label: `adj ${types.join('/')}`, types, u: (pos, h) => h.adjTypes(pos, types) };
    }
    case 'neg_adj_obj': {
      const types = resolveTypes(spec.element);
      return { id: personId, category: 'adj_obj', subType: 'neg_adj_obj', kind: 'unary', label: `!adj ${types.join('/')}`, types, u: (pos, h) => !h.adjTypes(pos, types) };
    }
    case 'same_room':
      return { id: personId, category: 'person_room', subType: 'same_room', kind: 'binary', deps: [personId, spec.target], label: `sameRoom(${spec.target})`, b: (p1, p2, h) => h.room(p1) === h.room(p2) };
    case 'neg_same_room':
      return { id: personId, category: 'person_room', subType: 'neg_same_room', kind: 'binary', deps: [personId, spec.target], label: `!sameRoom(${spec.target})`, b: (p1, p2, h) => h.room(p1) !== h.room(p2) };
    case 'alone_in_room':
      return { id: personId, category: 'person_room', subType: 'alone_in_room', kind: 'global', aloneSelf: true, label: 'aloneInRoom', g: (a, h) => Object.values(a).filter((pos) => h.room(pos) === h.room(a[personId])).length === 1 };
    case 'alone_with':
      return {
        id: personId, category: 'person_room', subType: 'alone_with', kind: 'global', aloneWith: spec.target, deps: [personId, spec.target],
        label: `aloneWith(${spec.target})`,
        b: (p1, p2, h) => h.room(p1) === h.room(p2),
        g: (a, h) => h.room(a[personId]) === h.room(a[spec.target]) && Object.values(a).filter((pos) => h.room(pos) === h.room(a[personId])).length === 2,
      };
    case 'adj_person':
      return { id: personId, category: 'adj_person', subType: 'adj_person', kind: 'binary', deps: [personId, spec.target], label: `adjPerson(${spec.target})`, b: (p1, p2, h) => h.adjPos(p1, p2) };
    case 'neg_adj_person':
      return { id: personId, category: 'adj_person', subType: 'neg_adj_person', kind: 'binary', deps: [personId, spec.target], label: `!adjPerson(${spec.target})`, b: (p1, p2, h) => !h.adjPos(p1, p2) };
    case 'exact_dist': {
      const d = spec.distance || 1;
      const axis = spec.axis; // 'col' | 'row'
      const dir = spec.dir;   // 'E' | 'W' | 'N' | 'S'
      const neg = Boolean(spec.negated);
      const check = (p1, p2) => {
        const hit = axis === 'col'
          ? (dir === 'E' ? p1[1] === p2[1] + d : p1[1] === p2[1] - d)
          : (dir === 'S' ? p1[0] === p2[0] + d : p1[0] === p2[0] - d);
        return neg ? !hit : hit;
      };
      return { id: personId, category: 'exact_dist', subType: neg ? 'neg_exact_dist' : 'exact_dist', kind: 'binary', deps: [personId, spec.target], label: `${neg ? '!' : ''}${d}${axis}${dir}(${spec.target})`, b: check };
    }
    case 'exact_dist_role': {
      const d = spec.distance || 1;
      const axis = spec.axis;
      const dir = spec.dir;
      const targetCheck = spec.room
        ? (pos, h) => h.room(pos) === spec.room
        : (pos, h) => h.onTypes(pos, resolveTypes(spec.element));
      const matchPair = (p1, p2) => axis === 'col'
        ? (dir === 'E' ? p1[1] === p2[1] + d : p1[1] === p2[1] - d)
        : (dir === 'S' ? p1[0] === p2[0] + d : p1[0] === p2[0] - d);
      return {
        id: personId, category: 'exact_dist', subType: 'exact_dist', kind: 'global',
        roleTarget: { targetCheck, matchPair },
        label: `${d}${axis}${dir}(role:${spec.room || spec.element})`,
        g: (a, h) => Object.entries(a).some(([oid, pos]) => oid !== personId && targetCheck(pos, h) && matchPair(a[personId], pos)),
      };
    }
    case 'dir': {
      const dir = spec.dir;
      const neg = Boolean(spec.negated);
      const check = (p1, p2) => {
        const hit = dir === 'N' ? p1[0] < p2[0] : dir === 'S' ? p1[0] > p2[0] : dir === 'E' ? p1[1] > p2[1] : p1[1] < p2[1];
        return neg ? !hit : hit;
      };
      return { id: personId, category: 'direction', subType: neg ? 'neg_dir' : 'dir', kind: 'binary', deps: [personId, spec.target], label: `${neg ? '!' : ''}${dir}(${spec.target})`, b: check };
    }
    case 'between': {
      const axis = spec.axis === 'row' ? 0 : 1;
      return {
        id: personId, category: 'direction', subType: 'between', kind: 'global', deps: [personId, spec.targetA, spec.targetB],
        label: `between(${spec.targetA},${spec.targetB})`,
        g: (a) => {
          const x = a[personId][axis], a1 = a[spec.targetA][axis], a2 = a[spec.targetB][axis];
          return (x > Math.min(a1, a2) && x < Math.max(a1, a2));
        },
      };
    }
    case 'room_count':
      return {
        id: personId, category: 'room_count', subType: 'room_count', kind: 'global',
        label: `count(${spec.room})=${spec.count}`,
        g: (a, h) => Object.values(a).filter((pos) => h.room(pos) === spec.room).length === spec.count,
      };
    default:
      throw new Error(`Unbekannter Constraint-Typ: ${spec.type}`);
  }
}

function parseClues(puzzle, elementSet) {
  const constraints = [];
  const parseErrors = [];
  const personByName = new Map();
  for (const person of puzzle.people) {
    personByName.set(person.name.toLowerCase(), person.id);
  }
  const sortedPersonNames = [...personByName.keys()].sort((a, b) => b.length - a.length || a.localeCompare(b, 'de'));
  const personPat = sortedPersonNames.map(escapeRe).join('|');

  const roomByName = new Map();
  for (const [code, def] of Object.entries(puzzle.rooms)) {
    roomByName.set(def.name.toLowerCase(), code);
  }
  const sortedRoomNames = [...roomByName.keys()].sort((a, b) => b.length - a.length || a.localeCompare(b, 'de'));
  const roomPat = sortedRoomNames.map(escapeRe).join('|');
  const objPat = elementSet.sortedAliases.map(escapeRe).join('|');

  const dirCode = (word) => ({ 'nördlich': 'N', 'südlich': 'S', 'östlich': 'E', 'westlich': 'W' }[word.toLowerCase()]);
  const numVal = (w) => (/^ein/i.test(w) ? 1 : parseInt(w, 10));

  for (const person of puzzle.people) {
    if (person.isVictim) continue;

    // Option 1: explicit structured constraints (for scenario generators)
    if (Array.isArray(person.constraints)) {
      for (const spec of person.constraints) {
        constraints.push(compileStructuredConstraint(person.id, spec, elementSet));
      }
      continue;
    }

    const rawText = stripHtml(person.clue);
    if (!rawText) {
      parseErrors.push(`${person.name}: leerer Hinweis.`);
      continue;
    }

    let text = rawText;
    const personMatches = [];
    const pushSpec = (offset, spec) => {
      const c = compileStructuredConstraint(person.id, spec, elementSet);
      c._offset = offset;
      personMatches.push(c);
    };
    const consume = (re, handler) => {
      text = text.replace(re, (...args) => {
        const offset = args[args.length - 2];
        handler(offset, ...args);
        // Preserve character offsets so later regexes report exact original positions
        return ' '.repeat(args[0].length);
      });
    };

    // Pre-scan all explicit person mentions in reading order for accurate "ihm"/"ihr" resolution
    const personMentions = [];
    if (personPat) {
      const mRe = new RegExp(`(?<![\\wäöüß-])(${personPat})(?![\\wäöüß-])`, 'gi');
      let m;
      while ((m = mRe.exec(rawText)) !== null) {
        personMentions.push({ offset: m.index, id: personByName.get(m[1].toLowerCase()) });
      }
    }
    const resolveTarget = (tok, offset) => {
      if (/^(?:ihm|ihr)$/i.test(tok)) {
        const prev = personMentions.filter((pm) => pm.offset < offset).pop();
        if (!prev) parseErrors.push(`${person.name}: Pronomen "${tok}" ohne vorherige Bezugsperson.`);
        return prev ? prev.id : null;
      }
      return personByName.get(tok.toLowerCase()) || null;
    };

    // 1. Exact distance to a role ("genau eine Spalte westlich von jemandem auf einer Bank / auf dem Anleger")
    if (objPat) {
      consume(
        new RegExp(`(?:genau\\s+)?(eine|einer|\\d+)\\s+(Spalten?|Zeilen?)\\s+(östlich|westlich|nördlich|südlich)\\s+von\\s+jemandem\\s+auf\\s+(?:einer|einem|der|dem)\\s+(${objPat})(?![\\wäöüß-])`, 'gi'),
        (off, _, nW, axW, dirW, objW) => {
          pushSpec(off, { type: 'exact_dist_role', distance: numVal(nW), axis: /^spalte/i.test(axW) ? 'col' : 'row', dir: dirCode(dirW), element: objW });
        }
      );
    }
    if (roomPat) {
      consume(
        new RegExp(`(?:genau\\s+)?(eine|einer|\\d+)\\s+(Spalten?|Zeilen?)\\s+(östlich|westlich|nördlich|südlich)\\s+von\\s+jemandem\\s+(?:in|im|auf|am|an)\\s+(?:dem|der|den)?\\s*(${roomPat})(?![\\wäöüß-])`, 'gi'),
        (off, _, nW, axW, dirW, rmW) => {
          pushSpec(off, { type: 'exact_dist_role', distance: numVal(nW), axis: /^spalte/i.test(axW) ? 'col' : 'row', dir: dirCode(dirW), room: roomByName.get(rmW.toLowerCase()) });
        }
      );
    }

    // 2. Person-room relations ("nicht zusammen mit X", "allein mit X", "zusammen mit X", "im selben Raum wie X")
    if (personPat) {
      consume(
        new RegExp(`(nicht\\s+)?(?:zusammen\\s+mit|im\\s+selben\\s+(?:Raum|Bereich)\\s+wie)\\s+(${personPat})(?![\\wäöüß-])`, 'gi'),
        (off, _, neg, pW) => {
          pushSpec(off, { type: neg ? 'neg_same_room' : 'same_room', target: resolveTarget(pW, off) });
        }
      );
      consume(
        new RegExp(`allein\\s+mit\\s+(${personPat})(?![\\wäöüß-])`, 'gi'),
        (off, _, pW) => {
          pushSpec(off, { type: 'alone_with', target: resolveTarget(pW, off) });
        }
      );
    }

    // 3. Alone in room ("allein auf dem Volkspark-Weg" or "allein in seinem/ihrem Bereich/Raum")
    if (roomPat) {
      consume(
        new RegExp(`allein\\s+(?:in|im|auf|am|an)\\s+(?:dem|der|den)?\\s*(${roomPat})(?![\\wäöüß-])`, 'gi'),
        (off, _, rmW) => {
          pushSpec(off, { type: 'room', room: roomByName.get(rmW.toLowerCase()) });
          pushSpec(off + 1, { type: 'alone_in_room' });
        }
      );
    }
    consume(/allein\s+in\s+(?:seinem|ihrem)\s+(?:Bereich|Raum)/gi, (off) => {
      pushSpec(off, { type: 'alone_in_room' });
    });

    // 4. Exact grid distance to a person ("genau eine Spalte östlich von X / ihm / ihr")
    if (personPat) {
      consume(
        new RegExp(`(nicht\\s+)?(?:genau\\s+)?(eine|einer|\\d+)\\s+(Spalten?|Zeilen?)\\s+(östlich|westlich|nördlich|südlich)\\s+von\\s+(${personPat}|ihm|ihr)(?![\\wäöüß-])`, 'gi'),
        (off, _, neg, nW, axW, dirW, pW) => {
          pushSpec(off, { type: 'exact_dist', negated: Boolean(neg), distance: numVal(nW), axis: /^spalte/i.test(axW) ? 'col' : 'row', dir: dirCode(dirW), target: resolveTarget(pW, off) });
        }
      );
    }

    // 5. Between two people ("zwischen A und B")
    if (personPat) {
      consume(
        new RegExp(`(?:in\\s+(?:einer\\s+)?(Zeile|Spalte)\\s+)?zwischen\\s+(${personPat})\\s+und\\s+(${personPat})(?![\\wäöüß-])`, 'gi'),
        (off, _, axW, pA, pB) => {
          pushSpec(off, { type: 'between', axis: axW && /^zeile/i.test(axW) ? 'row' : 'col', targetA: resolveTarget(pA, off), targetB: resolveTarget(pB, off) });
        }
      );
    }

    // 6. Relative direction ("nördlich und östlich von Gerd" / "(nicht) westlich von Gunnar")
    if (personPat) {
      consume(
        new RegExp(`(nicht\\s+)?(nördlich|südlich|östlich|westlich)(?:\\s+und\\s+(nördlich|südlich|östlich|westlich))?\\s+von\\s+(${personPat}|ihm|ihr)(?![\\wäöüß-])`, 'gi'),
        (off, _, neg, d1, d2, pW) => {
          const target = resolveTarget(pW, off);
          pushSpec(off, { type: 'dir', negated: Boolean(neg), dir: dirCode(d1), target });
          if (d2) pushSpec(off + 1, { type: 'dir', negated: Boolean(neg), dir: dirCode(d2), target });
        }
      );
    }

    // 7. Adjacency to object ("(nicht) neben einem/einer/dem/der <Obj>")
    if (objPat) {
      consume(
        new RegExp(`(nicht\\s+)?neben\\s+(?:einer|einem|der|dem)\\s+(${objPat})(?![\\wäöüß-])`, 'gi'),
        (off, _, neg, objW) => {
          pushSpec(off, { type: neg ? 'neg_adj_obj' : 'adj_obj', element: objW });
        }
      );
    }

    // 8. Adjacency to person ("(nicht) (direkt) neben <Person>")
    if (personPat) {
      consume(
        new RegExp(`(nicht\\s+)?(?:direkt\\s+)?neben\\s+(${personPat}|ihm|ihr)(?![\\wäöüß-])`, 'gi'),
        (off, _, neg, pW) => {
          pushSpec(off, { type: neg ? 'neg_adj_person' : 'adj_person', target: resolveTarget(pW, off) });
        }
      );
    }

    // 9. Position on furniture ("saß/stand/lag (nicht) auf einer/der Bank/Stuhl")
    if (objPat) {
      consume(
        new RegExp(`(nicht\\s+)?auf\\s+(?:einer|einem|der|dem)\\s+(${objPat})(?![\\wäöüß-])`, 'gi'),
        (off, _, neg, objW) => {
          pushSpec(off, { type: neg ? 'neg_on_obj' : 'on_obj', element: objW });
        }
      );
    }

    // 10. Room count ("in [Raum] war niemand / genau N Person")
    if (roomPat) {
      consume(
        new RegExp(`in\\s+(?:dem|der)?\\s*(${roomPat})\\s+war\\s+(niemand|genau\\s+\\d+\\s+Person(?:en)?)`, 'gi'),
        (off, _, rmW, cntW) => {
          const count = /niemand/i.test(cntW) ? 0 : parseInt(cntW.match(/\d+/)[0], 10);
          pushSpec(off, { type: 'room_count', room: roomByName.get(rmW.toLowerCase()), count });
        }
      );
    }

    // 11. Room membership ("(nicht) in/im/auf/am/an [Raum]")
    if (roomPat) {
      consume(
        new RegExp(`(nicht\\s+)?(?:in|im|auf|am|an)\\s+(?:dem|der|den)?\\s*(${roomPat})(?![\\wäöüß-])`, 'gi'),
        (off, _, neg, rmW) => {
          pushSpec(off, { type: neg ? 'neg_room' : 'room', room: roomByName.get(rmW.toLowerCase()) });
        }
      );
    }

    personMatches.sort((a, b) => a._offset - b._offset);
    if (personMatches.length === 0) {
      parseErrors.push(`${person.name}: keine Bedingung aus "${rawText}" erkannt.`);
    }
    // Fail-loud check for leftover meaningful constraint keywords (Unicode-safe word boundaries)
    const leftover = text
      .replace(/(?<![\wäöüß])(?:Er|Sie|war|stand|saß|lag|und|aber|sowie|genau)(?![\wäöüß])/gi, '')
      .replace(/[.,;:\s]/g, '');
    if (leftover.length > 0) {
      parseErrors.push(`${person.name}: nicht erkannter Hinweistext "${text.trim()}" (Original: "${rawText}").`);
    }

    constraints.push(...personMatches);
  }

  return { constraints, parseErrors };
}

// =========================================================================
// 5. DETERMINISTIC PROPAGATION: 1-STEP DIRECT (LEICHT) & AC-3 (MITTEL)
// =========================================================================
function runDirectPropagation(puzzle, constraints, h) {
  // Pure 1-step deduction from already-placed people (anchors -> row/col cross-out -> binary refs to placed people).
  // Intentionally NO AC-3 between unplaced people, NO hidden singles, NO victim rule.
  const ids = puzzle.people.map((x) => x.id).sort();
  const uBy = Object.fromEntries(ids.map((id) => [id, []]));
  const binEdges = [];
  const roleChecks = [];
  for (const c of constraints) {
    if (c.u) uBy[c.id].push(c.u);
    if (c.b && c.deps && c.deps.length === 2) binEdges.push({ a: c.deps[0], b: c.deps[1], fn: c.b });
    if (c.roleTarget) roleChecks.push({ id: c.id, ...c.roleTarget });
  }
  const dom = Object.fromEntries(ids.map((id) => [
    id,
    h.freeCells.filter((pos) => uBy[id].every((fn) => fn(pos, h))),
  ]));

  let changed = true;
  while (changed) {
    changed = false;
    for (const id of ids) {
      if (dom[id].length !== 1) continue;
      const [r, c] = dom[id][0];
      for (const oid of ids) {
        if (oid === id) continue;
        const prev = dom[oid].length;
        dom[oid] = dom[oid].filter(([or, oc]) => or !== r && oc !== c);
        if (dom[oid].length < prev) changed = true;
      }
    }
    for (const { a, b, fn } of binEdges) {
      if (dom[b].length === 1) {
        const pb = dom[b][0];
        const prev = dom[a].length;
        dom[a] = dom[a].filter((pa) => pa[0] !== pb[0] && pa[1] !== pb[1] && fn(pa, pb, h));
        if (dom[a].length < prev) changed = true;
      }
      if (dom[a].length === 1) {
        const pa = dom[a][0];
        const prev = dom[b].length;
        dom[b] = dom[b].filter((pb) => pa[0] !== pb[0] && pa[1] !== pb[1] && fn(pa, pb, h));
        if (dom[b].length < prev) changed = true;
      }
    }
    // Role target only triggers in 1-step mode once every potential role-holder is already placed
    for (const rc of roleChecks) {
      const unplacedCanHold = ids.some((oid) => oid !== rc.id && dom[oid].length > 1 && dom[oid].some((pos) => rc.targetCheck(pos, h)));
      if (!unplacedCanHold) {
        const placedHolders = ids.filter((oid) => oid !== rc.id && dom[oid].length === 1 && rc.targetCheck(dom[oid][0], h)).map((oid) => dom[oid][0]);
        const prev = dom[rc.id].length;
        dom[rc.id] = dom[rc.id].filter((p1) => placedHolders.some((p2) => p1[0] !== p2[0] && p1[1] !== p2[1] && rc.matchPair(p1, p2)));
        if (dom[rc.id].length < prev) changed = true;
      }
    }
  }
  return { solved: ids.every((id) => dom[id].length === 1) };
}

function runLocalPropagation(puzzle, constraints, h) {
  const ids = puzzle.people.map((x) => x.id).sort();
  const uBy = Object.fromEntries(ids.map((id) => [id, []]));
  const binEdges = [];
  const aloneSelfIds = new Set();
  const aloneWithPairs = [];
  const roleChecks = [];

  for (const c of constraints) {
    if (c.u) uBy[c.id].push(c.u);
    if (c.b && c.deps && c.deps.length === 2) {
      binEdges.push({ a: c.deps[0], b: c.deps[1], fn: c.b });
    }
    if (c.aloneSelf) aloneSelfIds.add(c.id);
    if (c.aloneWith) aloneWithPairs.push([c.id, c.aloneWith]);
    if (c.roleTarget) roleChecks.push({ id: c.id, ...c.roleTarget });
  }

  const dom = Object.fromEntries(ids.map((id) => [
    id,
    h.freeCells.filter((pos) => uBy[id].every((fn) => fn(pos, h))),
  ]));

  let changed = true;
  while (changed) {
    changed = false;

    // 1. Naked singles: row/col elimination + alone_in_room elimination
    for (const id of ids) {
      if (dom[id].length === 1) {
        const [r, c] = dom[id][0];
        const rm = h.room([r, c]);
        for (const oid of ids) {
          if (oid === id) continue;
          const prev = dom[oid].length;
          dom[oid] = dom[oid].filter(([or, oc]) => {
            if (or === r || oc === c) return false;
            if (aloneSelfIds.has(id) && h.room([or, oc]) === rm) return false;
            return true;
          });
          if (dom[oid].length < prev) changed = true;
        }
      } else if (aloneSelfIds.has(id) && dom[id].length > 1) {
        // If all remaining cells of an "alone" person are in a single room, exclude that room for others!
        const rooms = new Set(dom[id].map((pos) => h.room(pos)));
        if (rooms.size === 1) {
          const onlyRoom = [...rooms][0];
          for (const oid of ids) {
            if (oid === id) continue;
            const prev = dom[oid].length;
            dom[oid] = dom[oid].filter((pos) => h.room(pos) !== onlyRoom);
            if (dom[oid].length < prev) changed = true;
          }
        }
      }
    }

    // 2. alone_with: if both share a unique room, exclude that room for all others
    for (const [p1, p2] of aloneWithPairs) {
      const r1 = new Set(dom[p1].map((pos) => h.room(pos)));
      const r2 = new Set(dom[p2].map((pos) => h.room(pos)));
      const shared = [...r1].filter((rm) => r2.has(rm));
      if (shared.length === 1) {
        const onlyRoom = shared[0];
        for (const oid of ids) {
          if (oid === p1 || oid === p2) continue;
          const prev = dom[oid].length;
          dom[oid] = dom[oid].filter((pos) => h.room(pos) !== onlyRoom);
          if (dom[oid].length < prev) changed = true;
        }
      }
    }

    // 3. Hidden singles: if a row or column exists in only ONE person's domain, lock that person to it
    for (let r = 0; r < h.N; r++) {
      const owners = ids.filter((id) => dom[id].some(([pr]) => pr === r));
      if (owners.length === 1) {
        const id = owners[0];
        const prev = dom[id].length;
        dom[id] = dom[id].filter(([pr]) => pr === r);
        if (dom[id].length < prev) changed = true;
      }
    }
    for (let c = 0; c < h.N; c++) {
      const owners = ids.filter((id) => dom[id].some(([, pc]) => pc === c));
      if (owners.length === 1) {
        const id = owners[0];
        const prev = dom[id].length;
        dom[id] = dom[id].filter(([, pc]) => pc === c);
        if (dom[id].length < prev) changed = true;
      }
    }

    // 4. Arc consistency (AC-3) on all binary constraints
    for (const { a, b, fn } of binEdges) {
      const prevA = dom[a].length;
      dom[a] = dom[a].filter((pa) => dom[b].some((pb) => pa[0] !== pb[0] && pa[1] !== pb[1] && fn(pa, pb, h)));
      if (dom[a].length < prevA) changed = true;

      const prevB = dom[b].length;
      dom[b] = dom[b].filter((pb) => dom[a].some((pa) => pa[0] !== pb[0] && pa[1] !== pb[1] && fn(pa, pb, h)));
      if (dom[b].length < prevB) changed = true;
    }

    // 5. Existential role support ("1 col W of someone in room/on obj")
    for (const rc of roleChecks) {
      const prev = dom[rc.id].length;
      dom[rc.id] = dom[rc.id].filter((p1) =>
        ids.some((oid) => oid !== rc.id && dom[oid].some((p2) => p1[0] !== p2[0] && p1[1] !== p2[1] && rc.targetCheck(p2, h) && rc.matchPair(p1, p2)))
      );
      if (dom[rc.id].length < prev) changed = true;
    }
  }

  return {
    solved: ids.every((id) => dom[id].length === 1),
    remainingDomains: Object.fromEntries(ids.map((id) => [id, dom[id].length])),
  };
}

// =========================================================================
// 6. DETERMINISTIC EXACT BACKTRACKING SOLVER
// =========================================================================
function solveExact(puzzle, constraints, h, { useVictimRule = true, limit = 5 } = {}) {
  const ids = puzzle.people.map((x) => x.id);
  const victim = puzzle.people.find((x) => x.isVictim);
  const victimId = victim ? victim.id : null;

  const uBy = Object.fromEntries(ids.map((id) => [id, []]));
  const relChecks = [];
  for (const c of constraints) {
    if (c.u) uBy[c.id].push(c.u);
    if (c.b && c.deps) {
      relChecks.push({ deps: c.deps, fn: (a) => c.b(a[c.deps[0]], a[c.deps[1]], h) });
    }
    if (c.g) {
      relChecks.push({ deps: c.deps || ids, fn: (a) => c.g(a, h) });
    }
  }

  const cands = Object.fromEntries(ids.map((id) => [
    id,
    h.freeCells.filter((pos) => uBy[id].every((fn) => fn(pos, h))),
  ]));

  // 100% deterministic variable order: fewest candidates, tie-break by id
  const order = ids.slice().sort((a, b) => cands[a].length - cands[b].length || a.localeCompare(b));
  const orderPos = Object.fromEntries(order.map((id, i) => [id, i]));
  const checksAt = Array.from({ length: order.length }, () => []);
  for (const rc of relChecks) {
    const last = Math.max(...rc.deps.map((d) => orderPos[d]));
    checksAt[last].push(rc.fn);
  }

  const solutions = [];
  const usedR = new Set(), usedC = new Set();
  const assign = {};

  function dfs(idx) {
    if (solutions.length >= limit) return;
    if (idx === order.length) {
      if (useVictimRule && victimId) {
        const vr = h.room(assign[victimId]);
        const inVR = ids.filter((id) => h.room(assign[id]) === vr);
        if (inVR.length !== 2) return;
        solutions.push({ assign: { ...assign }, victimRoomOccupants: inVR });
      } else {
        const vr = victimId ? h.room(assign[victimId]) : null;
        const inVR = vr ? ids.filter((id) => h.room(assign[id]) === vr) : [];
        solutions.push({ assign: { ...assign }, victimRoomOccupants: inVR });
      }
      return;
    }
    const id = order[idx];
    for (const pos of cands[id]) {
      if (usedR.has(pos[0]) || usedC.has(pos[1])) continue;
      assign[id] = pos;
      let ok = true;
      for (const fn of checksAt[idx]) {
        if (!fn(assign)) { ok = false; break; }
      }
      if (ok) {
        usedR.add(pos[0]);
        usedC.add(pos[1]);
        dfs(idx + 1);
        usedR.delete(pos[0]);
        usedC.delete(pos[1]);
      }
      delete assign[id];
      if (solutions.length >= limit) return;
    }
  }
  dfs(0);

  return { solutions, unaryCandidates: cands };
}

// =========================================================================
// 7. FULL PUZZLE AUDITOR (RULES + REDUNDANCY + DIFFICULTY TIERS)
// =========================================================================
function checkPuzzle(puzzle, elementSet, { objectInfo = null } = {}) {
  const ruleErrors = [];
  const designIssues = [];

  // A. Structural & swappable element-set validation
  const N = puzzle.roomRows.length;
  if (!Array.isArray(puzzle.roomRows) || N === 0) {
    ruleErrors.push('Leeres roomRows-Raster.');
    return { id: puzzle.id, ruleErrors, designIssues };
  }
  if (puzzle.people.length !== N) {
    ruleErrors.push(`Personenanzahl (${puzzle.people.length}) != Rastergröße (${N}).`);
  }
  for (let r = 0; r < N; r++) {
    if (puzzle.roomRows[r].length !== N) ruleErrors.push(`Zeile ${r} hat Länge ${puzzle.roomRows[r].length} != ${N}.`);
    for (let c = 0; c < N; c++) {
      const code = puzzle.roomRows[r][c];
      if (!puzzle.rooms[code]) ruleErrors.push(`Unbekannter Raumcode "${code}" an [${r},${c}].`);
    }
  }
  const seenObj = new Set();
  for (const o of puzzle.objects || []) {
    const key = `${o.r},${o.c}`;
    if (seenObj.has(key)) ruleErrors.push(`Doppeltes Objekt an [${o.r},${o.c}].`);
    seenObj.add(key);
    const elDef = elementSet.elements[o.type];
    if (!elDef) {
      ruleErrors.push(`Objekttyp "${o.type}" fehlt im Elemente-Set "${elementSet.name}".`);
    } else if (typeof o.blocked === 'boolean' && o.blocked !== elDef.blocked) {
      ruleErrors.push(`Objekt "${o.type}" an [${o.r},${o.c}] hat blocked=${o.blocked}, Elemente-Set fordert blocked=${elDef.blocked}.`);
    }
    if (objectInfo && objectInfo[o.type]) {
      const oi = objectInfo[o.type];
      if (elDef && oi.blocked !== elDef.blocked) {
        ruleErrors.push(`OBJECT_INFO.${o.type}.blocked (${oi.blocked}) != Elemente-Set (${elDef.blocked}).`);
      }
      if (!oi.name || !oi.desc) {
        ruleErrors.push(`OBJECT_INFO.${o.type} fehlen name oder desc für die Element-Übersicht.`);
      }
    }
  }

  // B. Wall/edge ban check
  for (const person of puzzle.people) {
    if (person.clue && BANNED_WALL_RE.test(stripHtml(person.clue))) {
      ruleErrors.push(`${person.name}: verbotener Planrand-/Wand-Hinweis ("${stripHtml(person.clue)}").`);
    }
  }

  // C. Parse clues & validate on_obj targets against walkable element set
  const { constraints, parseErrors } = parseClues(puzzle, elementSet);
  ruleErrors.push(...parseErrors);
  for (const c of constraints) {
    if (c.subType === 'on_obj' && c.types) {
      const anyWalkable = c.types.some((t) => elementSet.elements[t] && !elementSet.elements[t].blocked);
      if (!anyWalkable) {
        ruleErrors.push(`${c.id}: "${c.label}" setzt Person auf blockiertes Element!`);
      }
    }
  }

  // D. Exact deterministic solver (strict same-room, cross-room, without victim rule)
  const hStrict = createBoardContext(puzzle, elementSet, true);
  const hCross = createBoardContext(puzzle, elementSet, false);

  const rStrict = solveExact(puzzle, constraints, hStrict, { useVictimRule: true, limit: 5 });
  const rCross = solveExact(puzzle, constraints, hCross, { useVictimRule: true, limit: 5 });
  const rNoVic = solveExact(puzzle, constraints, hStrict, { useVictimRule: false, limit: 5 });
  const directProp = runDirectPropagation(puzzle, constraints, hStrict);
  const localProp = runLocalPropagation(puzzle, constraints, hStrict);

  if (rStrict.solutions.length !== 1) {
    ruleErrors.push(`Strenge Murdoku-Regeln liefern ${rStrict.solutions.length} Lösungen (erwartet: genau 1).`);
  }
  if (rCross.solutions.length !== 1) {
    designIssues.push(`Ohne Wand-Prüfung ergeben sich ${rCross.solutions.length} Lösungen (mögliche Wand-Falle).`);
  }

  // Verify stored solution & murdererId (if provided)
  const victim = puzzle.people.find((x) => x.isVictim);
  if (rStrict.solutions.length === 1 && puzzle.solution) {
    const sol = rStrict.solutions[0];
    for (const person of puzzle.people) {
      const exp = puzzle.solution[person.id];
      const got = sol.assign[person.id];
      if (!exp || exp[0] !== got[0] || exp[1] !== got[1]) {
        ruleErrors.push(`Lösungs-Abweichung bei ${person.name}: erwartet [${exp}], Solver liefert [${got}].`);
      }
      if (exp && hStrict.isBlocked(exp)) {
        ruleErrors.push(`${person.name} steht in solution auf blockiertem Feld [${exp}].`);
      }
    }
    if (victim && puzzle.murdererId) {
      const murderer = sol.victimRoomOccupants.find((id) => id !== victim.id);
      if (murderer !== puzzle.murdererId) {
        ruleErrors.push(`Täter-Abweichung: erwartet "${puzzle.murdererId}", Solver liefert "${murderer}".`);
      }
    }
  }

  // E. Local redundancy check (vacuous unary or over-specified person clue)
  let directAnchors = 0;
  let noRoomCount = 0;
  for (const person of puzzle.people) {
    if (person.isVictim) continue;
    const pClauses = constraints.filter((c) => c.id === person.id);
    const uCl = pClauses.filter((c) => c.u);
    const nonU = pClauses.filter((c) => !c.u);
    if (!pClauses.some((c) => c.subType === 'room')) noRoomCount++;

    let cells = hStrict.freeCells;
    for (let i = 0; i < uCl.length; i++) {
      const prev = cells.length;
      cells = cells.filter((pos) => uCl[i].u(pos, hStrict));
      if (cells.length === prev) {
        ruleErrors.push(`${person.name}: wirkungslose Bedingung "${uCl[i].label}" (eliminiert 0 Kandidaten).`);
      }
      if (cells.length === 1 && (i < uCl.length - 1 || nonU.length > 0)) {
        ruleErrors.push(`${person.name}: doppelter/überbestimmter Hinweis nach "${uCl[i].label}" (bereits 1 Feld eindeutig).`);
      }
    }
    if (cells.length === 1) directAnchors++;
  }

  // F. Card order (adjacent predecessor/successor references) & clue variety
  let adjRefs = 0;
  for (let i = 0; i < puzzle.people.length; i++) {
    const p = puzzle.people[i];
    const refs = new Set();
    for (const c of constraints) {
      if (c.id === p.id && c.deps) {
        for (const d of c.deps) if (d !== p.id) refs.add(d);
      }
    }
    if (i > 0 && refs.has(puzzle.people[i - 1].id)) adjRefs++;
    if (i + 1 < puzzle.people.length && refs.has(puzzle.people[i + 1].id)) adjRefs++;
  }

  const categories = new Set(constraints.map((c) => c.category));
  const subTypeCounts = {};
  for (const c of constraints) {
    // Count specific clue types (room membership itself is basic, track repeats on all types except basic room for Leicht)
    subTypeCounts[c.subType] = (subTypeCounts[c.subType] || 0) + 1;
  }
  const repeatedTypes = Object.entries(subTypeCounts)
    .filter(([st, cnt]) => st !== 'room' && cnt > 2)
    .map(([st, cnt]) => `${st}=${cnt}x`);

  // G. Difficulty tier checks (Leicht / Mittel / Schwer per MURDOKU_REGELN.md)
  const diff = puzzle.diffLabel || '';
  const suspectsCount = puzzle.people.filter((x) => !x.isVictim).length;
  const maxLeichtAnchors = Math.max(2, Math.floor(suspectsCount / 2));
  const maxLeichtNoRoom = Math.floor(suspectsCount / 2);
  const minSchwerNoRoom = Math.ceil(suspectsCount / 2);

  if (repeatedTypes.length > 0) {
    designIssues.push(`Hinweistyp > 2x wiederholt: ${repeatedTypes.join(', ')}`);
  }
  if (diff === 'Leicht') {
    if (directAnchors < 1 || directAnchors > maxLeichtAnchors) {
      designIssues.push(`Leicht: erwartet 1–${maxLeichtAnchors} Direkt-Anker, hat ${directAnchors}.`);
    }
    if (noRoomCount > maxLeichtNoRoom) {
      designIssues.push(`Leicht: höchstens ${maxLeichtNoRoom} Verdächtige ohne Raumangabe erlaubt, hat ${noRoomCount}.`);
    }
    if (adjRefs > 1) designIssues.push(`Leicht: Nachbar-Bezüge=${adjRefs} (erlaubt <= 1).`);
    if (categories.size < 3) designIssues.push(`Leicht: nur ${categories.size} Kategorien (erwartet >= 3).`);
    if (rNoVic.solutions.length !== 1) designIssues.push(`Leicht: ohne Opfer-Regel ${rNoVic.solutions.length} Lösungen (erwartet 1).`);
    if (!directProp.solved) designIssues.push(`Leicht: nicht allein über 1-Schritt-Direktlogik ab den Ankern lösbar.`);
  } else if (diff === 'Mittel') {
    if (directAnchors !== 0) designIssues.push(`Mittel: erwartet 0 Direkt-Anker, hat ${directAnchors}.`);
    if (noRoomCount < 1) designIssues.push(`Mittel: erwartet >= 1 Verdächtigen ohne Raumangabe, hat ${noRoomCount}.`);
    if (adjRefs !== 0) designIssues.push(`Mittel: Nachbar-Bezüge=${adjRefs} (erwartet 0).`);
    if (categories.size < 4) designIssues.push(`Mittel: nur ${categories.size} Kategorien (erwartet >= 4).`);
    if (rNoVic.solutions.length !== 1) designIssues.push(`Mittel: ohne Opfer-Regel ${rNoVic.solutions.length} Lösungen (erwartet 1).`);
    if (directProp.solved) designIssues.push(`Mittel: zu leicht — bereits per 1-Schritt-Direktlogik lösbar.`);
    if (!localProp.solved) designIssues.push(`Mittel: nicht allein per lokaler 2-Karten-Propagation (AC-3) lösbar.`);
  } else if (diff === 'Schwer') {
    if (directAnchors !== 0) designIssues.push(`Schwer: erwartet 0 Direkt-Anker, hat ${directAnchors}.`);
    if (noRoomCount < minSchwerNoRoom) designIssues.push(`Schwer: erwartet >= ${minSchwerNoRoom} Verdächtige ohne Raumangabe, hat ${noRoomCount}.`);
    if (adjRefs !== 0) designIssues.push(`Schwer: Nachbar-Bezüge=${adjRefs} (erwartet 0).`);
    if (categories.size < 5) designIssues.push(`Schwer: nur ${categories.size} Kategorien (erwartet >= 5).`);
    if (rNoVic.solutions.length <= 1) designIssues.push(`Schwer: Opfer-Regel nicht nötig (ohne Opfer-Regel nur ${rNoVic.solutions.length} Lösung).`);
    if (localProp.solved) designIssues.push(`Schwer: zu leicht — allein per lokaler AC-3-Propagation lösbar.`);
  }

  return {
    id: puzzle.id,
    diffLabel: diff,
    metrics: {
      strict: rStrict.solutions.length,
      cross: rCross.solutions.length,
      withoutVictim: rNoVic.solutions.length,
      directSolved: directProp.solved,
      ac3Solved: localProp.solved,
      directAnchors,
      noRoomCount,
      adjRefs,
      categories: categories.size,
      subTypeCounts,
    },
    ruleErrors,
    designIssues,
  };
}

function checkPuzzles(puzzles, elementSet, opts = {}) {
  return puzzles.map((p) => checkPuzzle(p, elementSet, opts));
}

// =========================================================================
// 8. SELF-TEST (PROVES SCENARIO-AGNOSTIC SWAPPABLE ELEMENT SETS & EDGE CASES)
// =========================================================================
function runSelfTest() {
  const assert = require('assert');
  const classicSet = normalizeElementSet({
    name: 'Klassisches Herrenhaus',
    elements: {
      bett: { blocked: false, aliases: ['Bett'] },
      teppich: { blocked: false, aliases: ['Teppich'] },
      tisch: { blocked: true, aliases: ['Tisch'] },
      pflanze: { blocked: true, aliases: ['Pflanze'] },
    },
  });

  // 4x4 classic mansion puzzle using non-HVV rooms & objects
  const classicPuzzle = {
    id: 'herrenhaus_test',
    diffLabel: 'Leicht',
    rooms: { SZ: { name: 'Schlafzimmer' }, WZ: { name: 'Wohnzimmer' }, FL: { name: 'Flur' } },
    roomRows: [
      ['SZ', 'SZ', 'WZ', 'WZ'],
      ['SZ', 'SZ', 'WZ', 'WZ'],
      ['FL', 'FL', 'WZ', 'WZ'],
      ['FL', 'FL', 'FL', 'FL'],
    ],
    objects: [
      { r: 0, c: 0, type: 'bett', blocked: false },
      { r: 1, c: 3, type: 'tisch', blocked: true },
      { r: 2, c: 0, type: 'pflanze', blocked: true },
      { r: 3, c: 2, type: 'teppich', blocked: false },
    ],
    people: [
      { id: 'anna', name: 'Anna', clue: 'Sie lag auf dem Bett.' },
      { id: 'bruno', name: 'Bruno', clue: 'Er war im Wohnzimmer und stand neben dem Tisch.' },
      { id: 'clara', name: 'Clara', clue: 'Sie stand auf dem Teppich.' },
      { id: 'dieter', name: 'Dieter', isVictim: true, clue: 'Das Opfer. Er war allein mit dem Mörder.' },
    ],
    solution: { anna: [0, 0], bruno: [2, 3], clara: [3, 2], dieter: [1, 1] },
    murdererId: 'anna',
  };

  const rOk = checkPuzzle(classicPuzzle, classicSet);
  assert.strictEqual(rOk.ruleErrors.length, 0, `Classic valid test failed: ${rOk.ruleErrors.join('; ')}`);
  assert.strictEqual(rOk.metrics.strict, 1);

  // Swap element set: mark bett as blocked -> must fail!
  const blockedBettSet = normalizeElementSet({ walkable: ['teppich'], blocked: ['bett', 'tisch', 'pflanze'] });
  const rSwap = checkPuzzle(classicPuzzle, blockedBettSet);
  assert(rSwap.ruleErrors.length > 0, 'Swapping bett to blocked must raise ruleErrors');

  // Cross-wall "neben": put Bruno in FL [3,0] next to pflanze [2,0] vs WZ [2,2] next to tisch [1,3] — test wall blocking with pflanze at [2,1] in FL, Bruno in SZ [1,1]
  const wallPuzzle = JSON.parse(JSON.stringify(classicPuzzle));
  wallPuzzle.people[1].clue = 'Er war im Schlafzimmer und stand neben der Pflanze.'; // pflanze is in FL [2,0], separated by wall from SZ [1,0]!
  const rWall = checkPuzzle(wallPuzzle, classicSet);
  assert.strictEqual(rWall.metrics.strict, 0, 'Cross-wall neben must yield 0 strict solutions');

  // Banned wall clue must fail!
  const bannedWall = JSON.parse(JSON.stringify(classicPuzzle));
  bannedWall.people[1].clue = 'Er stand an der Ostwand.';
  assert(checkPuzzle(bannedWall, classicSet).ruleErrors.some((e) => e.includes('Planrand')), 'Banned wall clue must be rejected');

  console.log('SELF-TEST PASSED (swappable classic element set, wall-block, blocked-swap, wall-ban).');
}

// =========================================================================
// 9. CLI ENTRYPOINT
// =========================================================================
function main() {
  const args = process.argv.slice(2);
  let inputPath = 'index.html';
  let elementsPath = 'elements-hvv.json';
  let strictDesign = false;
  let asJson = false;

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--input' || a === '-i') inputPath = args[++i];
    else if (a === '--elements' || a === '-e') elementsPath = args[++i];
    else if (a === '--strict') strictDesign = true;
    else if (a === '--json') asJson = true;
    else if (a === '--self-test') { runSelfTest(); process.exit(0); }
    else if (a === '--help' || a === '-h') {
      console.log('Usage: node murdoku-checker.js --input <file.html|file.json> --elements <elements.json> [--strict] [--json] [--self-test]');
      process.exit(0);
    }
  }

  const elementSet = loadElementSet(path.resolve(elementsPath));
  const { puzzles, objectInfo } = loadPuzzles(path.resolve(inputPath));
  const results = checkPuzzles(puzzles, elementSet, { objectInfo });

  if (asJson) {
    console.log(JSON.stringify({ elementSet: elementSet.name, results }, null, 2));
  } else {
    console.log(`Murdoku-Prüfer · Elemente-Set: ${elementSet.name} (${Object.keys(elementSet.elements).length} Elemente) · ${results.length} Fälle\n`);
    for (const r of results) {
      const m = r.metrics;
      const status = r.ruleErrors.length > 0 ? 'FAIL' : (r.designIssues.length > 0 ? 'WARN' : 'PASS');
      console.log(
        `${status.padEnd(4)} ${r.id.padEnd(18)} (${(r.diffLabel || '-').padEnd(6)}) | ` +
        `strict=${m.strict} cross=${m.cross} noVic=${m.withoutVictim} dir=${m.directSolved ? 'Y' : 'N'} ac3=${m.ac3Solved ? 'Y' : 'N'} ` +
        `anker=${m.directAnchors} oRaum=${m.noRoomCount} adjRef=${m.adjRefs} kat=${m.categories}`
      );
      for (const e of r.ruleErrors) console.log(`     [REGEL-FEHLER] ${e}`);
      for (const w of r.designIssues) console.log(`     [DESIGN/STUFE] ${w}`);
    }
  }

  const failed = results.some((r) => r.ruleErrors.length > 0 || (strictDesign && r.designIssues.length > 0));
  process.exit(failed ? 1 : 0);
}

if (require.main === module) {
  main();
}

module.exports = { normalizeElementSet, loadElementSet, loadPuzzles, parseClues, createBoardContext, runDirectPropagation, runLocalPropagation, solveExact, checkPuzzle, checkPuzzles };
