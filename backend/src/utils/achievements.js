/** Achievement catalogue. `check` receives { user, counts } and returns true when earned. */
export const ACHIEVEMENTS = [
  { badge: 'first_words', name: 'First Words', description: 'Complete your first speaking session', icon: 'mic', check: ({ user }) => user.totalSessions >= 1 },
  { badge: 'streak_3', name: '3-Day Streak', description: 'Practise 3 days in a row', icon: 'flame', check: ({ user }) => user.streak >= 3 },
  { badge: 'streak_7', name: '7-Day Streak', description: 'Practise 7 days in a row', icon: 'flame', check: ({ user }) => user.streak >= 7 },
  { badge: 'streak_30', name: '30-Day Streak', description: 'Practise 30 days in a row', icon: 'trophy', check: ({ user }) => user.streak >= 30 },
  { badge: 'debate_rookie', name: 'Debate Rookie', description: 'Finish your first debate', icon: 'swords', check: ({ counts }) => counts.debates >= 1 },
  { badge: 'smooth_talker', name: 'Smooth Talker', description: 'Score 85+ fluency in a session', icon: 'zap', check: ({ counts }) => counts.bestFluency >= 85 },
  { badge: 'social_butterfly', name: 'Social Butterfly', description: 'Make 3 friends', icon: 'users', check: ({ user }) => (user.friends || []).length >= 3 },
  { badge: 'xp_1000', name: 'XP Hunter', description: 'Earn 1,000 XP', icon: 'star', check: ({ user }) => user.xp >= 1000 },
];
export const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100];
