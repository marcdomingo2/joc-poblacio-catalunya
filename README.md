# Població Catalunya — versió 3

## Què incorpora
- Dades georeferenciades d’Idescat a 1 de gener de 2025.
- 77.244 cel·les amb població publicada i 15.815 cel·les amb població suprimida.
- El mapa mostra un cercle mòbil i el radi es pot ajustar entre 2 i 35 km.
- Els reptes es trien d’una llista de valors calculats prèviament a partir de cercles possibles sobre les dades publicades.
- En comprovar, el joc suma la població de les cel·les el centroide de les quals queda dins del cercle.

## Com executar al Mac
1. Descomprimeix el ZIP.
2. Obre Terminal i entra a la carpeta `poblacio-catalunya-web-v3`.
3. Executa: `python3 -m http.server 8000 --bind 127.0.0.1`
4. Obre `http://localhost:8000` al navegador.
5. Per aturar el servidor, prem `Control + C` a Terminal.

Cal connexió a Internet per carregar Leaflet i el mapa OpenTopoMap.

## Limitacions importants de les dades i del càlcul
- Les cel·les són de resolució adaptativa: 62,5 m, 125 m o 250 m. No s’han sumat capes duplicades: el fitxer és un quadtree multiresolució únic.
- La població s’assigna al centroide de cada polígon. Per tant, el recompte dins del cercle és una estimació per centroides, no una intersecció exacta de superfícies.
- 15.815 cel·les de nivell 250 m tenen `TOTAL` nul perquè la població queda per sota del llindar de secret estadístic. No s’han comptat com a zero; la població que contenen és desconeguda en el fitxer publicat.
- El total publicat sumat és 8.032.919 habitants. No és el total real complet de Catalunya perquè exclou les cel·les suprimides.
- Els reptes i les respostes es calculen amb el mateix conjunt de població publicada, per fer-los comparables.

## Font
Idescat, *Població de Catalunya georeferenciada a 1 de gener de 2025*, fitxer `gridpoblacio01012025` i document `Metodologia arxius shape 2025.pdf`.
