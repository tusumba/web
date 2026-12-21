import campus from './posters/campus.svg';
import code from './posters/code.svg';
import vinyl from './posters/vinyl.svg';
import outdoors from './posters/outdoors.svg';
import chess from './posters/chess.svg';
import games from './posters/games.svg';
import tickets from './posters/tickets.svg';
import city from '../pages/profile/profile_cover.svg';

// Только оформление пустой обложки. Название и категория в API не меняются.
const themes: [RegExp, string][] = [
  [/хакатон|программир|разработк|робототех|hackathon|coding|devfest/i, code],
  [/концерт|музык|оркестр|джаз|караоке|вокал|фестивал|(?:^|\s)хор(?:а|у|ом|е|овой)?(?:\s|$)/i, vinyl],
  [/шахмат|chess/i, chess],
  [/настол|квиз|викторин|игротек|ролевы|мафия/i, games],
  [/лагер|поход|горны|экскурси|зимн|лыж|туризм|турист|прогулк|трекинг/i, outdoors],
  [/посвящен|студент|выпускн|университет|лекци|семинар|конференц|олимпиад/i, campus],
];

export function posterFor(name: string): string {
  const match = themes.find(([pattern]) => pattern.test(name));
  if (match) return match[1];
  // Одинаковая обложка при смене страницы, порядка выдачи и повторном открытии.
  const key = Array.from(name.trim()).reduce((value, char) => value + char.charCodeAt(0), 0);
  return key % 2 ? tickets : city;
}
