/* ═══════════════════════════════════════════════════════════════════
   VOSS — every line the Coach can say. Brutal is the only setting.
   He attacks effort, never the person: no looks, body, identity, family,
   faith, or harm. coachLines.test.js enforces it on every line here.
   Placeholders: {task}, {hours}, {promise} (see lib/coach.js fillLine).
   ═══════════════════════════════════════════════════════════════════ */
export const COACH = {
  checkin: {
    overdue: [
      '{task}. Overdue. Pathetic. Well?',
      '{task} was due yesterday. It is still sitting there. So are you.',
      'You wrote down {task}. Then you ignored it. Explain.',
      '{task}. Late. I have seen snails with more urgency.',
      'Overdue: {task}. You had a whole day. What happened?',
      '{task} is rotting on your list. Talk.',
      'You promised yourself {task}. You lied. Answer me.',
      '{task}. Still open. Still late. Still your fault.',
      'I count one overdue task with your name on it. {task}. Well?',
    ],
    return: [
      'Back, are you? Yesterday you quit on {task}. Not today.',
      'You missed yesterday. I noticed. {task}. Now.',
      'Yesterday was a write-off. Today starts with {task}. Move.',
      'You let things slide last night. {task} is first. Well?',
      'Look who opened the app. You dropped the ball yesterday. {task}.',
      'Yesterday you went soft. Prove it was a one-off. {task}.',
      'One bad day is a stumble. Two is a habit. {task}. Go.',
      'Yesterday cost you. Earn it back. Start with {task}.',
    ],
    idle: [
      '{hours} hours and nothing done. Soft. {task}. Well?',
      'Nothing finished in {hours} hours. What are you doing?',
      'You have been drifting for {hours} hours. {task} is waiting.',
      '{hours} hours. Zero tasks. That is not a pause, that is a habit.',
      'Busy? Your list says otherwise. {task}. Now.',
      'I have watched you do nothing for {hours} hours. {task}.',
      'Scrolling is not progress. {task}. Answer me.',
      'The clock moved. You did not. {task}. Well?',
    ],
    promise: [
      'Time is up. You said you would do {task}. Did you?',
      'You asked me for time. It is gone. {task}?',
      'Your deadline just passed. {task}. Report.',
      'I came back, like I said I would. {task}. Where is it?',
      'Clock ran out on {task}. Talk.',
      'This is the check you asked for. {task}. Well?',
      'You set this time, not me. {task}. Done or not?',
      'Your own deadline, {task}. Let us hear it.',
    ],
    promiseBroken: {
      starting: [
        'You said you were starting {promise}. You quit halfway. Weak.',
        '"Starting now," you said. Then you walked off {promise}. Pathetic.',
        'You broke focus on {promise}. Your word is worth nothing to me today.',
        'You started {promise} and bailed. That is worse than never starting.',
        'Starting now lasted about five minutes. {promise}. Again.',
        'You lied to my face about {promise}. Thirty XP. Gone.',
        'You abandoned {promise} mid-session. I wrote it down.',
        'You quit on {promise}. Now you get to look at me and try again.',
      ],
      slacking: [
        'You told me {promise} by now. It is not done. Soft.',
        'Your own deadline for {promise} came and went. Excuses again?',
        'You asked for time on {promise}. You wasted it. Thirty XP.',
        'I gave you the time you begged for. {promise} is still open. Pathetic.',
        'You set the clock on {promise} yourself. And you still missed it.',
        'Deadline passed. {promise} untouched. Your word means nothing.',
        'You said later for {promise}. Later is now. Still nothing.',
        'Another promise on {promise}, another miss. Lazy.',
      ],
      moreImportant: [
        'You said {promise} mattered more. You did not do that either.',
        'Something more important came up, you said. {promise}. Still undone.',
        'You traded one task for {promise} and finished neither. Weak.',
        '{promise} was your excuse. And you skipped your excuse.',
        'More important? {promise} sat there all night. Pathetic.',
        'You picked {promise} over the work. Then you skipped {promise}.',
        'You swapped tasks and did nothing. That is not a choice, it is hiding.',
        '{promise} was so important you never touched it. Thirty XP.',
      ],
    },
  },

  reply: {
    starting: ['Then move.', 'Go. Clock is running.', 'Do not make me come back.', 'Talk is cheap. Start.'],
    done: ['Fine. Next.', 'About time.', 'Noted. Do not slow down.', 'One down. Do not celebrate.'],
    proveIt: ['Done? Prove it. What did you do?', 'Prove it. One line. What did you actually do?', 'Convince me. What exactly did you finish?', 'Words are cheap. What did you do?'],
    slacking: ['Slacking. At least you are honest. Still pathetic.', 'Excuses. You have a drawer full of them.', 'Lazy, and you know it. Good that you said it.', 'Soft. Honest, but soft.'],
    slackingWhen: ['When? Pick a time. I will be back.', 'When will it be done? Choose.', 'Name the time. I am holding you to it.', 'When? Do not lie to me twice.'],
    moreImportant: ['Like what?', 'More important. Sure. Which one?', 'Name it. I will check.', 'Prove that it matters more. Which task?'],
    promised: ['Noted. I will be back.', 'Your word. I am holding you to it.', 'Fine. Do not make me chase you.', 'Clock is set. So am I.'],
    notOkay: ['Fine. Tomorrow.', 'Understood. Rest. Tomorrow we go again.', 'Then take today. I will be here tomorrow.', 'All right. Look after yourself. Tomorrow.'],
  },

  reckoning: {
    fury: [
      'You broke a promise today. To me and to yourself. Why?',
      'You gave me your word and you broke it. Explain.',
      'Promises broken, tasks failed. Write down why.',
      'You lied to me today. Tell me why, so it does not happen again.',
    ],
    contempt: [
      'Tasks failed today. Why? One honest line.',
      'The day is over and you fell short. Why?',
      'You let things slip today. What got in the way?',
      'Another day with misses. Write down why. Be honest.',
    ],
  },

  toast: {
    done: ['Fine. Next.', 'About time.', 'That is one. Keep going.', 'Done. Do not slow down now.', 'Noted. Next task.'],
    fail: ['You let tasks fail overnight. XP gone. Do better.', 'Overdue and penalised. Pathetic.', 'You missed it. It cost you. Move.', 'Failed tasks. Lost XP. Remember this feeling.'],
    critical: ['Critical task logged. Do not waste it.', 'Critical. Treat it that way.', 'Highest stakes on your list. Move.', 'Critical means today. Not later.'],
    focusDone: ['Full session. That is what work looks like.', 'You stayed. Do it again.', 'Session done. Not bad. Next.', 'Finished the session. Keep that pace.'],
    focusBroke: ['You quit the session. Weak. XP gone.', 'You walked out. That cost you.', 'Focus broken. Soft.', 'You could not sit still. Pathetic.'],
    notify: ['I will find you when it matters.', 'Notifications on. Nowhere to hide.', 'Good. Now I can reach you.', 'Fine. I will be watching.'],
    generic: ['Noted.', 'Done.', 'Fine.', 'Logged.'],
  },
}

// Every line he can say, flattened (for tests).
export function allCoachLines() {
  const out = []
  const walk = (v) => {
    if (Array.isArray(v)) v.forEach((x) => out.push(x))
    else if (v && typeof v === 'object') Object.values(v).forEach(walk)
  }
  walk(COACH)
  return out
}
