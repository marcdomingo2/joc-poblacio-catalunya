// Joc de població de Catalunya amb dades georeferenciades d'Idescat 2025.
const map = L.map('map').setView([41.75, 1.55], 8);
L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
  maxZoom: 17,
  attribution: '© OpenStreetMap contributors · © OpenTopoMap'
}).addTo(map);

const initial = [41.75, 1.55];
let radiusKm = 12;
let populationData = null;
let currentTarget = null;
const circle = L.circle(initial, {radius: radiusKm * 1000, color: '#176eb5', weight: 2, fillColor: '#2587d8', fillOpacity: .28}).addTo(map);
const marker = L.marker(initial, {draggable: true, title: 'Mou la figura'}).addTo(map);
marker.bindTooltip('La teva figura', {permanent: true, direction: 'top'});
marker.on('drag', () => circle.setLatLng(marker.getLatLng()));

const slider = document.getElementById('radius');
slider.addEventListener('input', () => {
  radiusKm = Number(slider.value);
  circle.setRadius(radiusKm * 1000);
  document.getElementById('radius-label').textContent = radiusKm.toLocaleString('ca-ES') + ' km';
  document.getElementById('score').textContent = '—';
  document.getElementById('score-description').textContent = 'Prem «Comprovar resposta» per calcular la població estimada.';
});

function newChallenge() {
  if (!populationData) return;
  const targets = populationData.challenge_targets;
  //currentTarget = targets[Math.floor(Math.random() * targets.length)];
  currentTarget = targets[Math.floor(Math.pow(Math.random(),4) * targets.length)];
  document.getElementById('target').textContent = currentTarget.toLocaleString('ca-ES') + ' habitants';
  document.getElementById('score').textContent = '—';
  document.getElementById('score-description').textContent = 'Mou el cercle i ajusta’n el radi. Després comprova la resposta.';
}

// Distància geodèsica aproximada entre dos punts (Haversine).
function distanceMeters(lat1, lon1, lat2, lon2) {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 6371008.8 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function estimatePopulation(lat, lon, radiusM) {
  let total = 0;
  // Cada fila és [latitud, longitud, població publicada].
  for (const cell of populationData.cells) {
    if (distanceMeters(lat, lon, cell[0], cell[1]) <= radiusM) total += cell[2];
  }
  return total;
}

document.getElementById('new-challenge').addEventListener('click', newChallenge);
document.getElementById('check').addEventListener('click', () => {
  if (!populationData || currentTarget === null) return;
  const pos = marker.getLatLng();
  const estimate = estimatePopulation(pos.lat, pos.lng, radiusKm * 1000);
  const relativeError = Math.abs(estimate - currentTarget) / Math.max(currentTarget, 1);
  const score = Math.max(0, Math.round(100 * (1 - relativeError)));
  document.getElementById('score').textContent = score.toLocaleString('ca-ES') + '%';
  document.getElementById('score-description').textContent =
    'Estimació del cercle: ' + estimate.toLocaleString('ca-ES') + ' habitants. Objectiu: ' + currentTarget.toLocaleString('ca-ES') + '. Error: ' + Math.round(relativeError * 100) + '%. (Puntuació basada en la diferència relativa.)';
});

fetch('population_idescat_2025.json')
  .then(response => { if (!response.ok) throw new Error('No s’ha pogut carregar population_idescat_2025.json'); return response.json(); })
  .then(data => {
    populationData = data;
    document.getElementById('score-description').textContent =
      'Dades Idescat 2025 carregades: ' + data.summary.published_cells.toLocaleString('ca-ES') + ' cel·les amb població publicada.';
    newChallenge();
  })
  .catch(error => {
    document.getElementById('target').textContent = 'Error de dades';
    document.getElementById('score-description').textContent = error.message + '. Comprova que el fitxer JSON és a la mateixa carpeta i obre el joc amb un servidor local.';
  });
