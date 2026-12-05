/* PhytoSight · città italiane per il meteo e serre dimostrative sulla mappa.
   [nome, regione, latitudine, longitudine, capoluogo di regione (1) o no (0)] */
window.PS_CITTA = [
  ['Torino', 'Piemonte', 45.070, 7.686, 1], ['Cuneo', 'Piemonte', 44.384, 7.543, 0], ['Asti', 'Piemonte', 44.900, 8.207, 0], ['Alessandria', 'Piemonte', 44.913, 8.615, 0], ['Novara', 'Piemonte', 45.446, 8.622, 0],
  ['Aosta', 'Valle d’Aosta', 45.737, 7.320, 1],
  ['Milano', 'Lombardia', 45.464, 9.190, 1], ['Bergamo', 'Lombardia', 45.698, 9.677, 0], ['Brescia', 'Lombardia', 45.541, 10.211, 0], ['Como', 'Lombardia', 45.808, 9.085, 0], ['Pavia', 'Lombardia', 45.185, 9.158, 0], ['Mantova', 'Lombardia', 45.156, 10.791, 0], ['Cremona', 'Lombardia', 45.133, 10.022, 0], ['Varese', 'Lombardia', 45.820, 8.825, 0],
  ['Trento', 'Trentino-Alto Adige', 46.067, 11.121, 1], ['Bolzano', 'Trentino-Alto Adige', 46.498, 11.354, 0],
  ['Venezia', 'Veneto', 45.440, 12.316, 1], ['Verona', 'Veneto', 45.438, 10.992, 0], ['Padova', 'Veneto', 45.406, 11.877, 0], ['Vicenza', 'Veneto', 45.545, 11.535, 0], ['Treviso', 'Veneto', 45.666, 12.243, 0],
  ['Trieste', 'Friuli-Venezia Giulia', 45.649, 13.777, 1], ['Udine', 'Friuli-Venezia Giulia', 46.063, 13.234, 0],
  ['Genova', 'Liguria', 44.405, 8.946, 1], ['La Spezia', 'Liguria', 44.102, 9.824, 0], ['Savona', 'Liguria', 44.309, 8.477, 0], ['Imperia', 'Liguria', 43.889, 8.039, 0],
  ['Bologna', 'Emilia-Romagna', 44.494, 11.342, 1], ['Parma', 'Emilia-Romagna', 44.801, 10.328, 0], ['Modena', 'Emilia-Romagna', 44.647, 10.925, 0], ['Reggio Emilia', 'Emilia-Romagna', 44.698, 10.631, 0], ['Ferrara', 'Emilia-Romagna', 44.838, 11.620, 0], ['Ravenna', 'Emilia-Romagna', 44.418, 12.204, 0], ['Rimini', 'Emilia-Romagna', 44.060, 12.566, 0],
  ['Firenze', 'Toscana', 43.770, 11.255, 1], ['Pisa', 'Toscana', 43.716, 10.402, 0], ['Siena', 'Toscana', 43.318, 11.331, 0], ['Lucca', 'Toscana', 43.843, 10.505, 0], ['Livorno', 'Toscana', 43.548, 10.311, 0], ['Arezzo', 'Toscana', 43.463, 11.880, 0], ['Grosseto', 'Toscana', 42.760, 11.114, 0],
  ['Perugia', 'Umbria', 43.112, 12.389, 1], ['Terni', 'Umbria', 42.563, 12.643, 0],
  ['Ancona', 'Marche', 43.616, 13.518, 1], ['Pesaro', 'Marche', 43.910, 12.913, 0], ['Macerata', 'Marche', 43.300, 13.453, 0], ['Ascoli Piceno', 'Marche', 42.854, 13.575, 0],
  ['Roma', 'Lazio', 41.893, 12.483, 1], ['Latina', 'Lazio', 41.468, 12.904, 0], ['Viterbo', 'Lazio', 42.417, 12.105, 0], ['Frosinone', 'Lazio', 41.640, 13.342, 0], ['Rieti', 'Lazio', 42.404, 12.857, 0],
  ['L’Aquila', 'Abruzzo', 42.350, 13.399, 1], ['Pescara', 'Abruzzo', 42.462, 14.214, 0], ['Chieti', 'Abruzzo', 42.351, 14.168, 0], ['Teramo', 'Abruzzo', 42.659, 13.704, 0],
  ['Campobasso', 'Molise', 41.561, 14.668, 1],
  ['Napoli', 'Campania', 40.852, 14.268, 1], ['Salerno', 'Campania', 40.683, 14.768, 0], ['Caserta', 'Campania', 41.074, 14.333, 0], ['Avellino', 'Campania', 40.915, 14.790, 0], ['Benevento', 'Campania', 41.130, 14.782, 0],
  ['Bari', 'Puglia', 41.117, 16.872, 1], ['Lecce', 'Puglia', 40.352, 18.172, 0], ['Foggia', 'Puglia', 41.462, 15.545, 0], ['Taranto', 'Puglia', 40.464, 17.247, 0], ['Brindisi', 'Puglia', 40.632, 17.936, 0],
  ['Potenza', 'Basilicata', 40.640, 15.806, 1], ['Matera', 'Basilicata', 40.666, 16.604, 0],
  ['Catanzaro', 'Calabria', 38.910, 16.587, 1], ['Reggio Calabria', 'Calabria', 38.111, 15.647, 0], ['Cosenza', 'Calabria', 39.298, 16.254, 0], ['Crotone', 'Calabria', 39.081, 17.127, 0],
  ['Palermo', 'Sicilia', 38.116, 13.361, 1], ['Catania', 'Sicilia', 37.502, 15.087, 0], ['Messina', 'Sicilia', 38.193, 15.554, 0], ['Siracusa', 'Sicilia', 37.075, 15.287, 0], ['Ragusa', 'Sicilia', 36.926, 14.725, 0], ['Agrigento', 'Sicilia', 37.311, 13.577, 0], ['Trapani', 'Sicilia', 38.018, 12.514, 0],
  ['Cagliari', 'Sardegna', 39.223, 9.122, 1], ['Sassari', 'Sardegna', 40.727, 8.561, 0], ['Nuoro', 'Sardegna', 40.321, 9.331, 0], ['Olbia', 'Sardegna', 40.923, 9.498, 0]
];

/* Serre PhytoSight DIMOSTRATIVE: posizioni di esempio in zone agricole reali, non serre esistenti.
   tipo: prototipo | modulo (1.000 m²) | campo (10 moduli, 1 ettaro) */
window.PS_SERRE = [
  { id: 'vittoria', nome: 'Vittoria', zona: 'Fascia trasformata · Ragusa', lat: 36.918, lon: 14.468, tipo: 'campo', coltura: 'Pomodorino e lattuga', salute: 91, stato: 'ok', nota: 'Al posto di un ettaro di vecchie serre in plastica.' },
  { id: 'pachino', nome: 'Pachino', zona: 'Siracusa', lat: 36.738, lon: 15.062, tipo: 'modulo', coltura: 'Pomodorino', salute: 84, stato: 'warn', nota: '2 piante segnalate dal carrello AI questa mattina.' },
  { id: 'sele', nome: 'Piana del Sele', zona: 'Battipaglia · Salerno', lat: 40.588, lon: 14.958, tipo: 'campo', coltura: 'Insalate da taglio', salute: 90, stato: 'ok', nota: 'Distretto delle insalate in busta: vendita diretta ai centri vicini.' },
  { id: 'latina', nome: 'Agro Pontino', zona: 'Latina', lat: 41.322, lon: 13.138, tipo: 'modulo', coltura: 'Lattuga e rucola', salute: 94, stato: 'ok', nota: 'A un’ora da Roma: verdura raccolta e consegnata in giornata.' },
  { id: 'albenga', nome: 'Albenga', zona: 'Piana di Albenga · Savona', lat: 44.062, lon: 8.188, tipo: 'modulo', coltura: 'Basilico', salute: 96, stato: 'ok', nota: 'Terra del basilico: la coltura che rende di più al chilo.' },
  { id: 'fucino', nome: 'Piana del Fucino', zona: 'Avezzano · L’Aquila', lat: 41.988, lon: 13.565, tipo: 'modulo', coltura: 'Insalate', salute: 92, stato: 'ok', nota: 'Inverni freddi: test del riscaldamento con le luci LED.' },
  { id: 'tavoliere', nome: 'Tavoliere', zona: 'Foggia', lat: 41.428, lon: 15.668, tipo: 'modulo', coltura: 'Lattuga', salute: 86, stato: 'warn', nota: 'Batteria del carrello AI al 34%: giornata nuvolosa.' },
  { id: 'campidano', nome: 'Campidano', zona: 'Serramanna · Sud Sardegna', lat: 39.405, lon: 8.935, tipo: 'modulo', coltura: 'Pomodoro e basilico', salute: 89, stato: 'ok', nota: 'Acqua piovana raccolta in un bacino comune.' },
  { id: 'padova', nome: 'Pianura padovana', zona: 'Padova', lat: 45.335, lon: 11.965, tipo: 'modulo', coltura: 'Lattuga', salute: 93, stato: 'ok', nota: 'Vicino alle mense scolastiche della città.' }
];
