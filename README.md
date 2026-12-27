# Població Catalunya

## Funcionament
- A cada repte, el programa tria una zona de Catalunya i hi dibuixa una figura aleatòria: cercle, quadrat, rectangle o triangle.
- La mida i l'orientació de les figures varien a cada repte.
- El jugador introdueix una estimació del nombre d'habitants dins la figura i prem «Comprovar resposta».
- Després de respondre, es mostra la població estimada, la diferència percentual i una puntuació de 0 a 100.
- Els centres dels reptes es trien a partir de cel·les de població publicada agrupades en quadrats geogràfics de 2 km. Es tria primer el quadrat per reduir el biaix causat per la malla més fina de les zones urbanes.

## Com executar al Mac
1. Descomprimeix el ZIP.
2. Obre Terminal i entra a la carpeta `poblacio-catalunya-web-v4`.
3. Executa: `python3 -m http.server 8000 --bind 127.0.0.1`
4. Obre `http://localhost:8000` al navegador.
5. Per aturar el servidor, prem `Control + C` a Terminal.

El fitxer `population_idescat_2025.json` ha d'estar a la mateixa carpeta que `index.html` i `game.js`. Aquesta versió inclou una còpia del JSON utilitzat en la versió anterior. Cal connexió a Internet per carregar Leaflet i el mapa OpenTopoMap.

## Mètode i limitacions
- La població d'una figura es calcula sumant la població de les cel·les publicades els centroides de les quals queden dins de la figura.
- La geometria de cercle o polígon es compara en metres mitjançant una projecció local aproximada.
- És una estimació per centroides, no una intersecció exacta entre les superfícies de les cel·les i la figura.
- Les cel·les amb població suprimida no tenen un valor publicat i no es compten. Per tant, les respostes poden ser inferiors a la població real, especialment en zones amb moltes cel·les suprimides.
- El percentatge d'encert es calcula a partir de l'error relatiu: `100 × (1 − |estimació − valor| / valor)`, limitat al rang 0–100.

## Com jugar
Accediu a: https://marcdomingo2.github.io/joc-poblacio-catalunya/ 

## Font
Idescat, *Població de Catalunya georeferenciada a 1 de gener de 2025*.
