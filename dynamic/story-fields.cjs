'use strict';

const storyTypes = Object.freeze({
  story: 'Ιστορίες από τα παλιά',
  narrative: 'Προσωπικές αφηγήσεις',
  memory: 'Αναμνήσεις',
  testimony: 'Μαρτυρίες',
  legend: 'Θρύλοι',
  tradition: 'Παραδόσεις',
  poem: 'Ποιήματα',
  literature: 'Λογοτεχνικά κείμενα',
});

const settlements = Object.freeze({ stavrodromi: 'Σταυροδρόμι', mavrada: 'Μαυράδα', both: 'Και οι δύο οικισμοί' });

module.exports = { storyTypes, settlements };
