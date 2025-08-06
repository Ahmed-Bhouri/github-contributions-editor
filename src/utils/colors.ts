export interface ContributionLevel {
  level: number;
  color: string;
  className: string;
}

// GitHub's contribution color mapping
export const CONTRIBUTION_LEVELS: ContributionLevel[] = [
  { level: 0, color: '#161b22', className: 'bg-github-green-0' },
  { level: 1, color: '#0e4429', className: 'bg-github-green-1' },
  { level: 2, color: '#006d32', className: 'bg-github-green-2' },
  { level: 3, color: '#26a641', className: 'bg-github-green-3' },
  { level: 4, color: '#39d353', className: 'bg-github-green-4' }
];

// Map GitHub API color to our level system
export const getColorLevel = (color: string): number => {
  const level = CONTRIBUTION_LEVELS.find(l => l.color.toLowerCase() === color.toLowerCase());
  
  // If exact match not found, try to map based on contribution count logic
  if (!level) {
    console.warn(`Unknown color: ${color}, defaulting to level 0`);
    return 0;
  }
  
  return level.level;
};

// Alternative function to get level from contribution count
export const getLevelFromCount = (count: number): number => {
  if (count === 0) return 0;
  if (count <= 3) return 1;
  if (count <= 6) return 2;
  if (count <= 9) return 3;
  return 4;
};

// Get color class name by level
export const getColorClassName = (level: number): string => {
  const contributionLevel = CONTRIBUTION_LEVELS[level] || CONTRIBUTION_LEVELS[0];
  return contributionLevel.className;
};

// Get next level when clicking (cycle through levels)
export const getNextLevel = (currentLevel: number): number => {
  if (currentLevel >= 4) {
    return 0; // Reset to original when at max
  }
  return currentLevel + 1;
};

// Calculate commits needed based on level difference
export const calculateCommitsNeeded = (originalCount: number, targetLevel: number, originalLevel: number): number => {
  if (targetLevel <= originalLevel) {
    return 0; // No additional commits needed
  }
  
  // Simple mapping: each level represents roughly this many commits
  const commitsPerLevel = [0, 1, 3, 6, 10];
  const targetCommits = commitsPerLevel[targetLevel] || 0;
  
  return Math.max(0, targetCommits - originalCount);
};