import Image from 'next/image'
import s from './visit.module.css'

export const zones = [
  { id:'hogwarts', name:'Poudlard', place:'Tour d’astronomie', title:'La huitième étoile',
    text:'La lunette était braquée sur la Grande Ourse. Iris compta une nouvelle fois les étoiles, retira ses lunettes et en essuya les verres avec le bas de sa chemise. Huit. La dernière clignotait à intervalles réguliers.\n\nElle céda sa place à son voisin, qui avait eu la bonne idée de venir avec son téléphone.\n\n« Filme un peu, pour voir. »',
    reply:'Basile lança l’enregistrement. Sur son écran, la huitième étoile venait de disparaître. À sa place, une petite fenêtre lui demandait l’autorisation d’accéder à sa position.\n\n« Iris… Tu crois que ça marche dans les deux sens ? »' },
  { id:'london', name:'Londres', place:'Camden Town', title:'Encore une chanson',
    text:'À la fin du concert, le public avait continué à chanter. Iris aussi, le temps de ranger les câbles et de fermer les étuis. Il y avait une bonne demi-heure que le dernier spectateur avait quitté la salle quand elle se décida enfin à débrancher les enceintes.\n\nTrois cents voix entamèrent le deuxième couplet.',
    reply:'Basile connaissait chacune des voix de la chorale de Poudlard. Il aurait juré reconnaître celle de son frère au premier rang.\n\n« Tu peux me repasser le début ? »\n\nEn suivant le regard d’Iris, il aperçut la prise qui pendait au bout de son bras.' },
  { id:'godrics-hollow', name:'Godric’s Hollow', place:'Place du village', title:'Une clé pour deux',
    text:'La vieille dame lui avait assuré que la chambre donnait sur la place. Iris ouvrit les rideaux et se retrouva nez à nez avec un garçon en pyjama qui, de l’autre côté de la vitre, venait de faire exactement la même chose.\n\nElle reconnut sa propre chambre derrière lui.',
    reply:'Basile essaya d’ouvrir la fenêtre. Elle résista. Il souffla sur le carreau et traça du doigt dans la buée, en prenant bien soin d’écrire à l’envers.\n\n« On est quel jour chez toi ? »' },
  { id:'ministry', name:'Ministère', place:'Bureau des Oubliators', title:'Le dossier 18-B',
    text:'Le dossier était arrivé par courrier moldu, affranchi au tarif ordinaire et adressé au bureau des Oubliators, six mètres sous une cabine téléphonique de Londres.\n\nIris déplia la lettre. Une seule phrase, écrite de sa main.\n\n« Si tu reçois ceci, ils ont recommencé. »',
    reply:'Basile referma la porte du bureau. Il sortit de sa poche une enveloppe identique, à ceci près qu’elle portait un timbre oblitéré huit ans plus tôt.\n\n« Avant que tu me poses la question, oui, je sais qui les envoie. Tu me l’as déjà demandé hier. »' }
]
export function Zones(){
  return <div className={s.zones}>{zones.map(z=>
    <a key={z.id} href={'/visite#'+z.id} className={s.zone}>
      <Image src={'/images/rp/zone-'+z.id+'.png'} alt="" fill sizes="(max-width:760px) 50vw, 310px" />
      <div><strong>{z.name}</strong><span>{z.title} ↗</span></div>
    </a>)}</div>
}
