// Població Catalunya — joc d'endevinar la població d'una figura aleatòria.
// La població s'estima comptant els centroides publicats que cauen dins la figura.

const map = L.map('map', { scrollWheelZoom: true }).setView([41.75, 1.55], 8);
L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
  maxZoom: 17,
  attribution: '© OpenStreetMap contributors · © OpenTopoMap'
}).addTo(map);

const numberFormat = new Intl.NumberFormat('ca-ES');
const EARTH_RADIUS = 6371008.8;
const REFERENCE_LAT = 41.6;
const METERS_PER_DEGREE = Math.PI * EARTH_RADIUS / 180;
const FIXED_LON_SCALE = Math.cos(REFERENCE_LAT * Math.PI / 180);

let populationData = null;
let populationPoints = [];
let centerBins = [];
let currentChallenge = null;
let challengeLayer = null;
let answered = false;

const $ = (id) => document.getElementById(id);
const newChallengeButton = $('new-challenge');
const guessInput = $('population-guess');
const checkButton = $('check');

// Projecció local aproximada en metres. És suficient per a les dimensions del joc.
function toLocalMeters(lat, lon, originLat, originLon) {
  return {
    x: (lon - originLon) * METERS_PER_DEGREE * Math.cos(originLat * Math.PI / 180),
    y: (lat - originLat) * METERS_PER_DEGREE
  };
}

function fromLocalMeters(x, y, originLat, originLon) {
  return [
    originLat + y / METERS_PER_DEGREE,
    originLon + x / (METERS_PER_DEGREE * Math.cos(originLat * Math.PI / 180))
  ];
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

// Escala logarítmica: fa més freqüents les figures petites i mitjanes,
// però manté la possibilitat que apareguin zones molt grans.
function randomLog(min, max) {
  return Math.exp(Math.log(min) + Math.random() * (Math.log(max) - Math.log(min)));
}

function rotatePoint(x, y, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: x * c - y * s, y: x * s + y * c };
}

function buildCenterBins(cells) {
  // Agrupar per quadrats de 2 km i triar primer el quadrat, no una cel·la
  // individual: així les àrees urbanes amb malla més fina no dominen tant.
  const binSize = 2000;
  const bins = new Map();
  for (const cell of cells) {
    const lat = cell[0];
    const lon = cell[1];
    const x = lon * METERS_PER_DEGREE * FIXED_LON_SCALE;
    const y = lat * METERS_PER_DEGREE;
    const bx = Math.floor(x / binSize);
    const by = Math.floor(y / binSize);
    const key = `${bx}:${by}`;
    if (!bins.has(key)) bins.set(key, []);
    bins.get(key).push([lat, lon]);
  }
  return Array.from(bins.values());
}

function chooseRandomCenter() {
  const bin = centerBins[Math.floor(Math.random() * centerBins.length)];
  return bin[Math.floor(Math.random() * bin.length)];
}

function makePolygonVertices(type, centerLat, centerLon) {
  const angle = randomBetween(0, Math.PI * 2);
  let points = [];
  let description = '';
  let areaKm2 = 0;

  if (type === 'square') {
    const side = randomLog(3000, 60000);
    const h = side / 2;
    points = [{x:-h,y:-h},{x:h,y:-h},{x:h,y:h},{x:-h,y:h}];
    description = `Costat: ${(side / 1000).toFixed(1)} km`;
    areaKm2 = side * side / 1e6;
  } else if (type === 'rectangle') {
    const width = randomLog(3000, 60000);
    const height = randomLog(3000, 60000);
    const w = width / 2;
    const h = height / 2;
    points = [{x:-w,y:-h},{x:w,y:-h},{x:w,y:h},{x:-w,y:h}];
    description = `Costats: ${(width / 1000).toFixed(1)} × ${(height / 1000).toFixed(1)} km`;
    areaKm2 = width * height / 1e6;
  } else {
    const side = randomLog(3000, 60000);
    const circumradius = side / Math.sqrt(3);
    points = [0, 1, 2].map(i => {
      const a = -Math.PI / 2 + i * (2 * Math.PI / 3);
      return { x: circumradius * Math.cos(a), y: circumradius * Math.sin(a) };
    });
    description = `Costat: ${(side / 1000).toFixed(1)} km`;
    areaKm2 = (Math.sqrt(3) / 4) * side * side / 1e6;
  }

  const rotated = points.map(p => rotatePoint(p.x, p.y, angle));
  return {
    type,
    vertices: rotated,
    latLngs: rotated.map(p => fromLocalMeters(p.x, p.y, centerLat, centerLon)),
    description,
    areaKm2
  };
}

function makeChallengeShape() {
  const [centerLat, centerLon] = chooseRandomCenter();
  const types = ['circle', 'square', 'rectangle', 'triangle'];
  const type = types[Math.floor(Math.random() * types.length)];

  if (type === 'circle') {
    const radius = randomLog(2000, 50000);
    return {
      type,
      center: [centerLat, centerLon],
      radius,
      description: `Radi: ${(radius / 1000).toFixed(1)} km`,
      areaKm2: Math.PI * radius * radius / 1e6
    };
  }
  return {
    ...makePolygonVertices(type, centerLat, centerLon),
    center: [centerLat, centerLon]
  };
}

function pointInPolygon(x, y, vertices) {
  let inside = false;
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
    const a = vertices[i];
    const b = vertices[j];
    const crosses = ((a.y > y) !== (b.y > y)) &&
      (x < (b.x - a.x) * (y - a.y) / ((b.y - a.y) || Number.EPSILON) + a.x);
    if (crosses) inside = !inside;
  }
  return inside;
}

function estimatePopulation(shape) {
  const [centerLat, centerLon] = shape.center;
  let total = 0;

  if (shape.type === 'circle') {
    const radiusSquared = shape.radius * shape.radius;
    for (const point of populationPoints) {
      const dx = (point.lon - centerLon) * METERS_PER_DEGREE * Math.cos(centerLat * Math.PI / 180);
      const dy = (point.lat - centerLat) * METERS_PER_DEGREE;
      if (dx * dx + dy * dy <= radiusSquared) total += point.population;
    }
    return total;
  }

  const vertices = shape.vertices;
  const xs = vertices.map(p => p.x);
  const ys = vertices.map(p => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);

  for (const point of populationPoints) {
    const x = (point.lon - centerLon) * METERS_PER_DEGREE * Math.cos(centerLat * Math.PI / 180);
    const y = (point.lat - centerLat) * METERS_PER_DEGREE;
    if (x < minX || x > maxX || y < minY || y > maxY) continue;
    if (pointInPolygon(x, y, vertices)) total += point.population;
  }
  return total;
}

function clearResult() {
  answered = false;
  guessInput.value = '';
  guessInput.disabled = false;
  checkButton.disabled = true;
  $('score').textContent = '—';
  $('score-description').textContent = 'Escriu una estimació i comprova la resposta.';
}

function renderChallenge(shape) {
  if (challengeLayer) map.removeLayer(challengeLayer);
  const style = {
    color: '#155f9a',
    weight: 3,
    opacity: 1,
    fillColor: '#3e9ad6',
    fillOpacity: 0.28
  };

  if (shape.type === 'circle') {
    challengeLayer = L.circle(shape.center, { ...style, radius: shape.radius });
  } else {
    challengeLayer = L.polygon(shape.latLngs, style);
  }
  challengeLayer.addTo(map);
  map.fitBounds(challengeLayer.getBounds(), { padding: [45, 45], maxZoom: 12 });

  const names = {
    circle: 'Cercle', square: 'Quadrat', rectangle: 'Rectangle', triangle: 'Triangle'
  };
  $('shape-name').textContent = `${names[shape.type]} · ${shape.description}`;
  $('shape-description').textContent = `Superfície aproximada: ${shape.areaKm2.toLocaleString('ca-ES', { maximumFractionDigits: 1 })} km². La figura està situada en una zona aleatòria de Catalunya.`;
  $('map-note').textContent = `${names[shape.type]} · ${shape.description} · Superfície: ${shape.areaKm2.toLocaleString('ca-ES', { maximumFractionDigits: 1 })} km²`;
}

function newChallenge() {
  if (!populationData || centerBins.length === 0) return;
  const shape = makeChallengeShape();
  shape.population = estimatePopulation(shape);
  currentChallenge = shape;
  renderChallenge(shape);
  clearResult();
}

function checkAnswer(event) {
  event.preventDefault();
  if (!currentChallenge || answered) return;
  const raw = guessInput.value.trim();
  const guess = Number(raw);
  if (raw === '' || !Number.isFinite(guess) || guess < 0) {
    guessInput.focus();
    return;
  }

  const actual = currentChallenge.population;
  const relativeError = Math.abs(guess - actual) / Math.max(actual, 1);
  const score = Math.max(0, Math.round(100 * (1 - relativeError)));
  const errorPercent = Math.round(relativeError * 100);

  $('score').textContent = `${score}%`;
  $('score-description').textContent = `A la zona marcada hi ha aproximadament ${numberFormat.format(actual)} habitants segons les dades publicades. La teva estimació ha estat de ${numberFormat.format(guess)} habitants (error del ${numberFormat.format(errorPercent)}%).`;
  answered = true;
  guessInput.disabled = true;
  checkButton.disabled = true;
}

newChallengeButton.addEventListener('click', newChallenge);
$('answer-form').addEventListener('submit', checkAnswer);

guessInput.addEventListener('input', () => {
  checkButton.disabled = !populationData || answered || guessInput.value.trim() === '' || Number(guessInput.value) < 0;
});

fetch('population_idescat_2025.json')
  .then(response => {
    if (!response.ok) throw new Error('No s’ha pogut carregar population_idescat_2025.json');
    return response.json();
  })
  .then(data => {
    if (!Array.isArray(data.cells) || data.cells.length === 0) {
      throw new Error('El JSON no conté la llista de cel·les esperada.');
    }
    populationData = data;
    populationPoints = data.cells.map(cell => ({ lat: Number(cell[0]), lon: Number(cell[1]), population: Number(cell[2]) }))
      .filter(point => Number.isFinite(point.lat) && Number.isFinite(point.lon) && Number.isFinite(point.population) && point.population > 0);
    centerBins = buildCenterBins(data.cells);
    $('map-note').textContent = `${numberFormat.format(populationPoints.length)} cel·les amb població publicada carregades.`;
    newChallengeButton.disabled = false;
    guessInput.disabled = false;
    newChallenge();
  })
  .catch(error => {
    $('shape-name').textContent = 'Error en carregar les dades';
    $('shape-description').textContent = `${error.message}. Comprova que population_idescat_2025.json sigui a la mateixa carpeta i obre el joc amb un servidor local.`;
    $('map-note').textContent = 'No s’han pogut carregar les dades de població.';
  });
