// Les mots d'ici : « y fait frette », « mes vitres », « mon bail ». Quand un mot de la demande n'est
// pas dans la carte, Florilège essaie aussi ceux-ci, sans rien demander à l'IA. Une petite IA connaît
// mal le français du Québec, et la dictée l'écrit au son.
//
// Chaque ligne est un groupe : tous ses mots se valent pour chercher. Essai : outils/tests/test_flora_reponses.mjs.
import { plat, racine } from './flora-apprend.js?v=20261229-2';

const GROUPES = `
frette, froid, gele
vitre, fenetre, chassis
char, auto, voiture, automobile
blonde, copine, conjointe
chum, ami, copain, conjoint
toutou, pitou, chien, chiot
minou, chat, chaton
bibitte, insecte, bestiole
jaser, parler, conversation, discuter
magasiner, acheter, achat, louer, magasin
epicerie, courses, provisions
souper, repas, manger
dejeuner, matin
vidanges, poubelle, dechets, ordures
piasse, dollar, argent
job, travail, emploi, boulot, ouvrage
appart, appartement, logement, logis
proprio, proprietaire, locateur
logis, logement, demenagement, bail, proprietaire
brasser, remuer, melanger, meler
chaudiere, seau
terre, compost, terreau
restant, reste, epluchure
patienter, attendre
noirceur, noir, obscurite
transplanter, repiquer, rempoter
soulier, chaussure, botte
linge, vetement
barnique, lunette
fournaise, chauffage, calorifere
maringouin, moustique
frigidaire, frigo, refrigerateur
balayeuse, aspirateur
traversier, bateau
ramasser, cueillir, recolter
bail, baille, loyer
demenagement, demenager, changer d appartement
abrier, abri, couvrir, couverture, voile
tuque, bonnet, chapeau
mitaine, gant
bordee, neige, tempete, poudrerie
toune, chanson, musique, morceau
gaz, essence
barrer, verrouiller, cle
siege, chaise, fauteuil, banc
lame, couteau, ciseau
aiguiser, affuter, affiler
sieste, somme, dormir
dodo, dormir, sommeil, nuit, insomnie
insomnie, reveil, dormir
stresse, stress, anxiete, angoisse, inquiet
trac, trembler, nerveux
peine, triste, tristesse, pleurer
medecin, docteur, clinique
dentiste, dent
veterinaire, vet, vaccin, piqure
puer, odeur, sentir, senteur
recette, cuisiner, cuire
pate, levain, pain, miche
patate, pomme de terre
ble d inde, mais
lumiere, clarte, eclairage, soleil
photo, portrait, image
etoile, constellation, ciel
meteore, etoile filante, perseides
fleuve, riviere, eau, vague
plage, vague, fleuve, bord de l eau
cadeau, offrir, gater
prof, professeur, enseignant, professeure
instrument, violon, violoncelle, guitare, piano
concert, recital, spectacle
grippe, rhume, fievre
velo, bicycle, bicyclette
ordi, ordinateur, portable
cell, cellulaire, telephone
menage, nettoyer, laver
fete, anniversaire
vacances, voyage, conge
jardin, potager, semis, plant
legume, tomate, courge, carotte
recolte, recolter, cueillir`.trim().split('\n').map(l => l.split(',').map(x => plat(x)));

const table = new Map();
for (const g of GROUPES) for (const m of g) { const r = racine(m); if (!table.has(r)) table.set(r, new Set()); for (const x of g) if (x !== m) table.get(r).add(x); }
// ['frette', 'vitre'] → ['froid', 'gele', 'fenetre', 'chassis']
export const motsDIci = mots => [...new Set(mots.flatMap(m => [...(table.get(racine(plat(m))) || [])]))].slice(0, 14);
