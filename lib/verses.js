'use strict';

// King James Version (public domain). Shown only to signed-in members.
const VERSES = [
  ['Thy word is a lamp unto my feet, and a light unto my path.', 'Psalm 119:105'],
  ['I can do all things through Christ which strengtheneth me.', 'Philippians 4:13'],
  ['Trust in the LORD with all thine heart; and lean not unto thine own understanding. In all thy ways acknowledge him, and he shall direct thy paths.', 'Proverbs 3:5–6'],
  ['Be strong and of a good courage; be not afraid, neither be thou dismayed: for the LORD thy God is with thee whithersoever thou goest.', 'Joshua 1:9'],
  ['Let your light so shine before men, that they may see your good works, and glorify your Father which is in heaven.', 'Matthew 5:16'],
  ['Behold, how good and how pleasant it is for brethren to dwell together in unity!', 'Psalm 133:1'],
  ['And let us not be weary in well doing: for in due season we shall reap, if we faint not.', 'Galatians 6:9'],
  ['Study to shew thyself approved unto God, a workman that needeth not to be ashamed, rightly dividing the word of truth.', '2 Timothy 2:15'],
  ['And let us consider one another to provoke unto love and to good works.', 'Hebrews 10:24'],
  ['God is our refuge and strength, a very present help in trouble.', 'Psalm 46:1']
];

// One verse per day, changing at midnight in Saudi Arabia (UTC+3).
const verseOfTheDay = (now = Date.now()) => VERSES[Math.floor((now + 3 * 3600e3) / 86400e3) % VERSES.length];

module.exports = { verseOfTheDay };
