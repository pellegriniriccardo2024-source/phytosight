# PhytoSight · app della serra

App web del team Agronext (Liceo tecnologico Galileo Galilei). Funziona dal browser del telefono, si può installare sulla schermata Home e lavora anche offline.

## Cosa c'è nella cartella

| File | A cosa serve |
| --- | --- |
| `index.html` | la pagina dell'app (grafica e testi) |
| `app.js` | meteo, sensori, avvisi, scansione delle foto, dentro la serra, mappa d'Italia, energia, demo |
| `serra3d.js` | i modelli 3D: prototipo, modulo da 1.000 m², campo da 1 ettaro |
| `config.js` | **le impostazioni del team**: città del meteo, link del modello, centralina |
| `luoghi.js` | le 85 città italiane del meteo e le 9 serre dimostrative sulla mappa (posizioni inventate, modificabili) |
| `italia.js` | il disegno dell'Italia per la mappa senza internet (dati Natural Earth, pubblico dominio) |
| `leaflet.js`, `leaflet.css` | Leaflet 1.9.4 (licenza BSD), la libreria della mappa |
| `sw.js`, `manifest.webmanifest`, icone | installazione sul telefono e funzionamento offline |
| `three.min.js`, `OrbitControls.js` | three.js r128 e OrbitControls (licenza MIT), inclusi così il 3D va anche senza internet |

## Pubblicarla su Vercel (5 minuti)

Come per il sito del torneo. Tutti i file vanno **nella stessa cartella**, senza sottocartelle e con i nomi esatti.

1. Apri `config.js` e inserisci il link del modello Teachable Machine del team (Teachable Machine → Esporta modello → Carica → Copia link). Se vuoi, cambia la città del meteo.
2. Dal computer, in questa cartella:
   ```
   npm i -g vercel
   vercel
   vercel --prod
   ```
   In alternativa, tutto dal browser: su github.com crea un repository, *Add file → Upload files* e trascina tutti i file; poi su vercel.com scegli *Add New → Project → Import* e seleziona quel repository.
3. Apri il link che Vercel ti dà dal telefono. Su iPhone: Condividi → *Aggiungi alla schermata Home*. Su Android: menu ⋮ → *Installa app*.

Una volta pubblicata:

- il meteo arriva dal vivo da Open-Meteo, in °C, con la posizione del telefono se l'utente la concede;
- le notifiche arrivano sul telefono anche ad app chiusa (Avvisi → *Attiva*);
- dopo la prima apertura l'app funziona anche in modalità aereo: il meteo mostra l'ultimo dato salvato e la mappa mostra l'Italia disegnata.

## La mappa

- Sfondo *Mappa*: © OpenStreetMap e CARTO. Sfondo *Satellite*: immagini Esri World Imagery (© Esri, Maxar, Earthstar Geographics), gratuite per progetti scolastici e dimostrativi.
- Le serre sulla mappa sono **posizioni dimostrative**: per spostarle basta cambiare latitudine e longitudine in `luoghi.js`.
- I pulsanti *Google Maps* e *Street View* aprono Google sul punto esatto. Le foto di Google non si possono copiare dentro l'app: per mostrarle direttamente nell'app servirebbe una chiave Google Maps Platform.

## Il modello Teachable Machine

L'app riconosce i nomi delle classi da sole: basta che contengano parole come *sana*, *virus* o *giallo*, *marciume*, *terriccio*. Le classi del team (pianta sana, marciume, virus e ingiallimento, terriccio) vanno già bene.
Senza modello l'app usa un'analisi del colore delle foglie che gira sul telefono.

## Collegare la serra vera (facoltativo)

Finché la centralina non è collegata, i sensori sono simulati in modo realistico. Per i dati veri, la centralina deve rispondere a un indirizzo con un JSON come questo (i campi mancanti restano simulati):

```json
{ "temp": 18.4, "hum": 71, "co2": 620, "soilA": 64, "soilB": 33, "soilC": 61, "batt": 84, "pv": 46, "tank": 78 }
```

Unità: °C, % di umidità, ppm, % di umidità del terreno, % di batteria, watt dei pannelli, % del serbatoio.
L'indirizzo va in `config.js` (`hub`) o nelle Impostazioni dell'app. Attenzione: un sito in `https` come Vercel può leggere solo indirizzi `https`, quindi la centralina deve essere raggiungibile in `https`, oppure si apre l'app dalla stessa rete locale in `http`.
