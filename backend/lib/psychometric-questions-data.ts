/**
 * Psychometric question seed data.
 *
 * Personality: verbatim 50-item IPIP Big-Five markers and +/− keys from
 * https://ipip.ori.org/newBigFive5broadKey.htm (public domain).
 * Aptitude: 30 SAMPLE questions (10 logical, 10 numerical, 10 verbal) for
 * user review, with exactly one correct answer each.
 *
 * This module is server-side only; never import it from the frontend.
 */
import type { PersonalityTrait, AptitudeSection } from "./psychometric-scoring";

export type PersonalitySeed = [number, PersonalityTrait, 1 | -1, string];
export type AptitudeSeed = [string, AptitudeSection, number, string, string[], number];

export const PERSONALITY_SEED: PersonalitySeed[] = [
  [1, "extraversion", 1, "Am the life of the party."],
  [6, "extraversion", -1, "Don't talk a lot."],
  [11, "extraversion", 1, "Feel comfortable around people."],
  [16, "extraversion", -1, "Keep in the background."],
  [21, "extraversion", 1, "Start conversations."],
  [26, "extraversion", -1, "Have little to say."],
  [31, "extraversion", 1, "Talk to a lot of different people at parties."],
  [36, "extraversion", -1, "Don't like to draw attention to myself."],
  [41, "extraversion", 1, "Don't mind being the center of attention."],
  [46, "extraversion", -1, "Am quiet around strangers."],
  [2, "agreeableness", -1, "Feel little concern for others."],
  [7, "agreeableness", 1, "Am interested in people."],
  [12, "agreeableness", -1, "Insult people."],
  [17, "agreeableness", 1, "Sympathize with others' feelings."],
  [22, "agreeableness", -1, "Am not interested in other people's problems."],
  [27, "agreeableness", 1, "Have a soft heart."],
  [32, "agreeableness", -1, "Am not really interested in others."],
  [37, "agreeableness", 1, "Take time out for others."],
  [42, "agreeableness", 1, "Feel others' emotions."],
  [47, "agreeableness", 1, "Make people feel at ease."],
  [3, "conscientiousness", 1, "Am always prepared."],
  [8, "conscientiousness", -1, "Leave my belongings around."],
  [13, "conscientiousness", 1, "Pay attention to details."],
  [18, "conscientiousness", -1, "Make a mess of things."],
  [23, "conscientiousness", 1, "Get chores done right away."],
  [28, "conscientiousness", -1, "Often forget to put things back in their proper place."],
  [33, "conscientiousness", 1, "Like order."],
  [38, "conscientiousness", -1, "Shirk my duties."],
  [43, "conscientiousness", 1, "Follow a schedule."],
  [48, "conscientiousness", 1, "Am exacting in my work."],
  [4, "emotional_stability", -1, "Get stressed out easily."],
  [9, "emotional_stability", 1, "Am relaxed most of the time."],
  [14, "emotional_stability", -1, "Worry about things."],
  [19, "emotional_stability", 1, "Seldom feel blue."],
  [24, "emotional_stability", -1, "Am easily disturbed."],
  [29, "emotional_stability", -1, "Get upset easily."],
  [34, "emotional_stability", -1, "Change my mood a lot."],
  [39, "emotional_stability", -1, "Have frequent mood swings."],
  [44, "emotional_stability", -1, "Get irritated easily."],
  [49, "emotional_stability", -1, "Often feel blue."],
  [5, "intellect", 1, "Have a rich vocabulary."],
  [10, "intellect", -1, "Have difficulty understanding abstract ideas."],
  [15, "intellect", 1, "Have a vivid imagination."],
  [20, "intellect", -1, "Am not interested in abstract ideas."],
  [25, "intellect", 1, "Have excellent ideas."],
  [30, "intellect", -1, "Do not have a good imagination."],
  [35, "intellect", 1, "Am quick to understand things."],
  [40, "intellect", 1, "Use difficult words."],
  [45, "intellect", 1, "Spend time reflecting on things."],
  [50, "intellect", 1, "Am full of ideas."],
];

export const APTITUDE_SEED: AptitudeSeed[] = [
  ["LOG-01", "logical", 1, "All roses are flowers. Some flowers fade quickly. Which statement must be true?", ["All roses fade quickly", "Some roses fade quickly", "No roses fade quickly", "None of the above can be concluded"], 3],
  ["LOG-02", "logical", 2, "If it rains, the match is cancelled. The match was not cancelled. What follows?", ["It rained", "It did not rain", "The match was postponed", "Not enough information"], 1],
  ["LOG-03", "logical", 3, "Complete the sequence: 2, 6, 12, 20, 30, ?", ["36", "40", "42", "44"], 2],
  ["LOG-04", "logical", 4, "A is taller than B. B is taller than C. C is taller than D. Who is the shortest?", ["A", "B", "C", "D"], 3],
  ["LOG-05", "logical", 5, "Which one does not belong with the others?", ["Triangle", "Square", "Circle", "Cube"], 3],
  ["LOG-06", "logical", 6, "Five people sit in a row: Ana is left of Ben, Ben is left of Cam, Cam is left of Dan, Dan is left of Eve. Who is in the middle?", ["Ana", "Ben", "Cam", "Dan"], 2],
  ["LOG-07", "logical", 7, "No cats are dogs. Mittens is a cat. What must be true?", ["Mittens is a dog", "Mittens is not a dog", "All dogs are cats", "Cannot be determined"], 1],
  ["LOG-08", "logical", 8, "Complete the letter series: A, C, E, G, ?", ["H", "I", "J", "K"], 1],
  ["LOG-09", "logical", 9, "Either the red box or the blue box contains the key, but not both. The red box does not contain the key. Where is the key?", ["Red box", "Blue box", "Neither box", "Both boxes"], 1],
  ["LOG-10", "logical", 10, "Every employee who works late gets a taxi. Dev worked late. What follows?", ["Dev got a taxi", "Dev did not get a taxi", "Dev walked home", "Dev is not an employee"], 0],
  ["NUM-01", "numerical", 1, "What is 15% of 200?", ["20", "25", "30", "35"], 2],
  ["NUM-02", "numerical", 2, "Calculate: 24 ÷ 6 + 3 × 2", ["9", "10", "12", "14"], 1],
  ["NUM-03", "numerical", 3, "A shop discounts an item by 20% from ₹500. What is the sale price?", ["₹400", "₹420", "₹450", "₹480"], 0],
  ["NUM-04", "numerical", 4, "What is the average of 10, 20, 30 and 40?", ["20", "25", "30", "35"], 1],
  ["NUM-05", "numerical", 5, "Two numbers are in the ratio 3 : 5 and their total is 64. What is the larger number?", ["24", "32", "40", "48"], 2],
  ["NUM-06", "numerical", 6, "A train covers 120 km in 2 hours. What is its average speed?", ["50 km/h", "60 km/h", "70 km/h", "80 km/h"], 1],
  ["NUM-07", "numerical", 7, "What is 2 to the power of 5 (2⁵)?", ["16", "25", "32", "64"], 2],
  ["NUM-08", "numerical", 8, "If 3x + 5 = 20, what is x?", ["3", "4", "5", "6"], 2],
  ["NUM-09", "numerical", 9, "A square has a perimeter of 36 cm. What is its area?", ["36 cm²", "72 cm²", "81 cm²", "96 cm²"], 2],
  ["NUM-10", "numerical", 10, "A bat and a ball cost ₹110 together. The bat costs ₹100 more than the ball. How much does the ball cost?", ["₹5", "₹10", "₹15", "₹55"], 0],
  ["VER-01", "verbal", 1, "Choose the closest synonym of 'meticulous'.", ["Careless", "Thorough", "Hasty", "Vague"], 1],
  ["VER-02", "verbal", 2, "Choose the antonym of 'scarce'.", ["Rare", "Abundant", "Limited", "Precious"], 1],
  ["VER-03", "verbal", 3, "The committee deferred the decision. 'Deferred' most nearly means:", ["Cancelled", "Postponed", "Approved", "Revised"], 1],
  ["VER-04", "verbal", 4, "Choose the grammatically correct sentence.", ["She don't like it", "She doesn't likes it", "She doesn't like it", "She not like it"], 2],
  ["VER-05", "verbal", 5, "Complete the analogy: Bird : Nest :: Bee : ?", ["Hive", "Honey", "Flower", "Wing"], 0],
  ["VER-06", "verbal", 6, "Despite the rain, the match continued. This means:", ["Rain stopped the match", "The match went ahead in the rain", "The match was cancelled", "It never rained"], 1],
  ["VER-07", "verbal", 7, "Choose the closest synonym of 'ephemeral'.", ["Permanent", "Short-lived", "Ancient", "Durable"], 1],
  ["VER-08", "verbal", 8, "Fill in the blank: 'The evidence was ___ enough to convince the panel.'", ["compelling", "compel", "compelled", "compellingly"], 0],
  ["VER-09", "verbal", 9, "Choose the antonym of 'candid'.", ["Honest", "Frank", "Guarded", "Direct"], 2],
  ["VER-10", "verbal", 10, "Choose the closest synonym of 'pragmatic'.", ["Idealistic", "Practical", "Theoretical", "Reckless"], 1],
];
