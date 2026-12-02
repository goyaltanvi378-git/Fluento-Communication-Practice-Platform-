export const speakingTopics = {
  'Daily Life': ['Describe your perfect morning routine.', 'Talk about a small habit that improved your life.', 'What does a perfect weekend look like for you?', 'Describe your favourite place in your home.'],
  Technology: ['How has your smartphone changed the way you live?', 'Explain a technology you wish existed.', 'Is AI a helper or a threat? Share your view.', 'Describe an app you cannot live without.'],
  Education: ['What makes a great teacher?', 'Describe the best lesson you ever learned.', 'Should students have less homework? Why?', 'How do you prefer to learn new skills?'],
  Career: ['Describe your dream job and why you want it.', 'Talk about a time you handled a difficult challenge at work or college.', 'What skills will matter most in the next 10 years?', 'How do you stay motivated when work is hard?'],
  Travel: ['Describe the best trip you ever took.', 'If you could live in any country, where would it be?', 'Talk about a local place every visitor should see.', 'What do you always pack and why?'],
  Entertainment: ['Describe a movie or series that inspired you.', 'Talk about your favourite kind of music and why.', 'What game or hobby do you enjoy most?', 'Who is a creator you admire and why?'],
};
export const topicCategories = Object.keys(speakingTopics);

export const debateTopicList = [
  { category: 'Technology', title: 'AI will replace human jobs.' },
  { category: 'Education', title: 'Online education is better than offline education.' },
  { category: 'Society', title: 'Social media does more harm than good.' },
  { category: 'Technology', title: 'Technology makes people less social.' },
  { category: 'Environment', title: 'Electric vehicles are the only solution to pollution.' },
  { category: 'Career', title: 'Remote work is better than working from an office.' },
  { category: 'Education', title: 'Exams are not a fair way to measure intelligence.' },
  { category: 'Society', title: 'Celebrities have a duty to be role models.' },
  { category: 'Environment', title: 'Plastic should be completely banned.' },
  { category: 'Career', title: 'A degree matters less than skills today.' },
];
export const debateCategories = ['Technology', 'Education', 'Society', 'Environment', 'Career'];

export const interviewBank = {
  hr: ['Tell me about yourself.', 'Why do you want to work with our company?', 'What are your greatest strengths and one weakness?', 'Where do you see yourself in five years?', 'Why should we hire you?', 'Describe a time you worked in a team.'],
  technical: ['Explain a project you built and the technologies you used.', 'How do you debug a problem you have never seen before?', 'Explain a technical concept to someone who is not technical.', 'Describe a time you improved the performance of something.', 'What is the difference between a process and a thread?', 'How do you keep your code maintainable?'],
  general: ['Describe a time you disagreed with someone and how you resolved it.', 'How do you handle pressure or tight deadlines?', 'Tell me about a team you enjoyed working in.', 'How would your friends describe you?', 'What is the best advice you have received?', 'Describe a challenge you overcame.'],
  intro: ['Introduce yourself in under one minute.', 'What are your hobbies and why do you enjoy them?', 'What makes you different from other candidates?', 'What is one thing you are proud of?'],
};
