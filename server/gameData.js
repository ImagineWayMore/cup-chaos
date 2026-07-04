// Deck building, shuffling, and rule presets for Cup Chaos.

export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
export const SUITS = [
  { symbol: '♠', name: 'spades', color: 'black' },
  { symbol: '♥', name: 'hearts', color: 'red' },
  { symbol: '♦', name: 'diamonds', color: 'red' },
  { symbol: '♣', name: 'clubs', color: 'black' },
]

const RANK_NAMES = {
  A: 'Ace', 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven',
  8: 'Eight', 9: 'Nine', 10: 'Ten', J: 'Jack', Q: 'Queen', K: 'King',
}

export function buildDeck() {
  const deck = []
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({
        suit: suit.symbol,
        suitName: suit.name,
        suitColor: suit.color,
        rank,
        displayName: `${RANK_NAMES[rank]} of ${suit.name[0].toUpperCase()}${suit.name.slice(1)}`,
        isDrawn: false,
      })
    }
  }
  return shuffle(deck)
}

export function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// Rule types: 'drink' or 'challenge'
const rule = (title, description, type) => ({ title, description, type })

export const PRESETS = {
  classic: {
    label: 'Classic',
    emoji: '👑',
    rules: {
      A: rule('Waterfall', 'Everyone starts drinking. You stop first, then the next person can stop, and so on around the circle.', 'drink'),
      2: rule('You', 'Choose someone to drink.', 'drink'),
      3: rule('Me', 'You drink.', 'drink'),
      4: rule('Floor', 'Last person to touch the floor drinks.', 'drink'),
      5: rule('Guys', 'All the guys drink.', 'drink'),
      6: rule('Chicks', 'All the girls drink.', 'drink'),
      7: rule('Heaven', 'Last person to point up drinks.', 'drink'),
      8: rule('Mate', 'Pick a mate. Whenever you drink, they drink too.', 'drink'),
      9: rule('Rhyme', 'Say a word. Go around rhyming it until someone fails. They drink.', 'drink'),
      10: rule('Categories', 'Pick a category. Go around naming items until someone fails. They drink.', 'drink'),
      J: rule('Rule', 'Make a rule everyone has to follow. Rule breakers drink.', 'drink'),
      Q: rule('Question Master', "You're the Question Master. Anyone who answers your questions drinks.", 'drink'),
      K: rule("King's Cup", 'Pour some of your drink into the center cup. Whoever draws the FINAL King finishes the cup!', 'drink'),
    },
  },
  wild: {
    label: 'Wild Party',
    emoji: '🔥',
    rules: {
      A: rule('Mega Waterfall', 'Waterfall — but reversed. The drawer stops LAST this time.', 'drink'),
      2: rule('Double You', 'Choose TWO people to drink.', 'drink'),
      3: rule('Me + Story', 'You drink AND tell the group your most recent embarrassing moment.', 'drink'),
      4: rule('Floor Frenzy', 'Last person to touch the floor drinks double.', 'drink'),
      5: rule('Dance Move', 'Show a dance move. Everyone copies it — or drinks.', 'drink'),
      6: rule('Truth or Drink', 'The group asks you one question. Answer honestly or drink.', 'drink'),
      7: rule('Heaven', 'Last to point up drinks and does 5 jumping jacks.', 'drink'),
      8: rule('Soulmate', 'Pick a mate. You two drink together for the rest of the game.', 'drink'),
      9: rule('Speed Rhyme', 'Rhyme round with a 3-second timer. Fail = drink twice.', 'drink'),
      10: rule('Spicy Categories', 'Pick a spicy category. First to blank drinks.', 'drink'),
      J: rule('Chaos Rule', 'Make an evil rule. Breakers drink double.', 'drink'),
      Q: rule('Question Master', 'Anyone who answers your questions drinks. For the REST of the game.', 'drink'),
      K: rule("King's Cup", 'Pour generously into the cup. Whoever draws the FINAL King chugs it ALL.', 'drink'),
    },
  },
  funny: {
    label: 'Funny Challenges',
    emoji: '🤪',
    rules: {
      A: rule('Accent Hour', 'Everyone must speak in an accent until the next Ace. Slip up = 1 point.', 'challenge'),
      2: rule('Impression', 'Pick someone. They must impersonate another player for one minute.', 'challenge'),
      3: rule('Confession', 'Share your weirdest habit with the group.', 'challenge'),
      4: rule('Animal Floor', 'Last to touch the floor talks like an animal for 2 turns.', 'challenge'),
      5: rule('Silly Walk', 'Invent a silly walk. Everyone must use it to cross the room.', 'challenge'),
      6: rule('Serenade', 'Sing one line of a song to the player on your left.', 'challenge'),
      7: rule('Statue', 'Last to freeze like a statue gets a dare.', 'challenge'),
      8: rule('Twin Mode', "Pick a twin. Copy each other's pose whenever either of you speaks.", 'challenge'),
      9: rule('Rhyme Rap', 'Rhyme round — but you have to RAP it.', 'challenge'),
      10: rule('Charades Blitz', 'Act out a movie in 15 seconds. If nobody guesses, everyone else gets a point.', 'challenge'),
      J: rule('Weird Rule', 'Make a ridiculous rule. Breakers do 5 push-ups.', 'challenge'),
      Q: rule('Question Master', 'Anyone who answers your questions must whisper for a full turn.', 'challenge'),
      K: rule('Grand Finale', 'Add a dare to the pool. Whoever draws the FINAL King performs the full dare show!', 'challenge'),
    },
  },
  clean: {
    label: 'Clean Mode',
    emoji: '✨',
    rules: {
      A: rule('Rapid Fire', 'You ask a rapid-fire question. Everyone answers instantly. Hesitate = 1 point.', 'challenge'),
      2: rule('You', 'Pick someone to do a 10-second challenge.', 'challenge'),
      3: rule('Me', 'Tell an embarrassing story about yourself.', 'challenge'),
      4: rule('Floor', 'Last person to touch the floor gets a point.', 'challenge'),
      5: rule('Most Likely', 'Group vote: who is most likely to… (you pick the question).', 'challenge'),
      6: rule('Compliments', 'Give someone a genuinely great compliment.', 'challenge'),
      7: rule('Heaven', 'Last person to point up gets a dare.', 'challenge'),
      8: rule('Partner', 'Pick a partner. They join you in your next challenge.', 'challenge'),
      9: rule('Rhyme Battle', 'Say a word. Go around rhyming. First to fail gets a point.', 'challenge'),
      10: rule('Category Battle', 'Pick a category. Go around naming items. First to blank gets a point.', 'challenge'),
      J: rule('Rule', 'Make a fun rule everyone must follow. Breakers get a point.', 'challenge'),
      Q: rule('Question Master', 'Anyone who answers your questions gets a point.', 'challenge'),
      K: rule('Final Challenge', 'Add a dare to the pool. Whoever draws the FINAL King does ALL the pooled dares!', 'challenge'),
    },
  },
  couples: {
    label: 'Couples / Friends',
    emoji: '💜',
    rules: {
      A: rule('Story Time', 'Everyone shares a favorite memory with someone in the room.', 'challenge'),
      2: rule('Appreciation', 'Pick someone and tell them what you appreciate about them.', 'challenge'),
      3: rule('Never Have I Ever', "Say a 'never have I ever'. Anyone who has, raises a hand and explains.", 'challenge'),
      4: rule('Floor', 'Last to touch the floor answers a deep question from the group.', 'challenge'),
      5: rule('Most Likely', "Group vote: who's most likely to…? The winner explains themselves.", 'challenge'),
      6: rule('First Impression', 'Share your honest first impression of the player to your right.', 'challenge'),
      7: rule('Heaven', 'Last to point up shares an unpopular opinion.', 'challenge'),
      8: rule('Duo', "Pick a partner. You answer each other's next questions together.", 'challenge'),
      9: rule('Story Chain', 'Start a story. Go around the circle, one sentence each.', 'challenge'),
      10: rule('Favorites', "Pick a 'favorites' category (food, movie…). Everyone answers.", 'challenge'),
      J: rule('House Rule', 'Make a cozy rule everyone follows.', 'challenge'),
      Q: rule('Question Master', 'Your questions must be answered honestly — or with a hug.', 'challenge'),
      K: rule('Big Toast', 'Write one line of a toast. Whoever draws the FINAL King delivers the full group toast!', 'challenge'),
    },
  },
}

export function presetRules(key) {
  const preset = PRESETS[key] || PRESETS.classic
  return JSON.parse(JSON.stringify(preset.rules))
}

const AVATAR_COLORS = [
  '#ff2d78', '#2de2ff', '#b6ff2d', '#ffd24d',
  '#a855f7', '#ff7a2d', '#2dff9e', '#ff4d4d',
  '#4d9fff', '#ff2dd4', '#d4ff2d', '#2dffdc',
]

export function avatarColor(index) {
  return AVATAR_COLORS[index % AVATAR_COLORS.length]
}
