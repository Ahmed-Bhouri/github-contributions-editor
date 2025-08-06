import React, { useState, useCallback } from 'react';
import ContributionGrid from './components/ContributionGrid';
import { GitHubAPI, ContributionDay, isValidGitHubToken } from './utils/github';
import { getColorLevel, getNextLevel, getColorClassName, calculateCommitsNeeded, CONTRIBUTION_LEVELS, getLevelFromCount } from './utils/colors';

interface CommitPlan {
  date: string;
  commits: number;
}

function App() {
  const [token, setToken] = useState<string>('');
  const [contributions, setContributions] = useState<ContributionDay[][]>([]);
  const [modifiedContributions, setModifiedContributions] = useState<ContributionDay[][]>([]);
  // Track user click modifications separately from GitHub data
  const [userModifications, setUserModifications] = useState<Map<string, number>>(new Map());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [showTokenInput, setShowTokenInput] = useState(false);

  const handleTokenSubmit = useCallback((inputToken: string) => {
    if (!isValidGitHubToken(inputToken)) {
      setError('Invalid GitHub token format. Please use a classic token (ghp_...) or fine-grained token (github_pat_...).');
      return;
    }
    setToken(inputToken);
    setShowTokenInput(false);
    setError('');
  }, []);

  const fetchContributions = useCallback(async () => {
    if (!token) {
      setError('Please enter a GitHub token first.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      console.log('Starting to fetch contributions with token:', token.substring(0, 10) + '...');
      const api = new GitHubAPI(token);
      const data = await api.fetchContributions();
      
      console.log('Received data in App component:', data);
      console.log('Data structure - weeks:', data.length);
      console.log('Sample week:', data[0]);
      console.log('Sample day from first week:', data[0]?.[0]);
      
      setContributions(data);
      // Reset user modifications when fetching new data
      setUserModifications(new Map());
      // Initially, modified contributions are the same as original
      const clonedData = JSON.parse(JSON.stringify(data));
      console.log('Cloned data for modifications:', clonedData);
      setModifiedContributions(clonedData); // Deep clone
      
      console.log('State updated successfully');
    } catch (err) {
      console.error('Error in fetchContributions:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch contributions');
    } finally {
      setLoading(false);
    }
  }, [token]);

  // Calculate final contribution state based on original data + user modifications
  const calculateFinalContributions = useCallback((originalContributions: ContributionDay[][], modifications: Map<string, number>) => {
    return originalContributions.map((week, weekIndex) =>
      week.map((day, dayIndex) => {
        const dayKey = `${weekIndex}-${dayIndex}`;
        const userClicks = modifications.get(dayKey) || 0;
        // Use color first, fallback to contribution count if color mapping fails
        let originalLevel = getColorLevel(day.color);
        if (originalLevel === 0 && day.contributionCount > 0) {
          originalLevel = getLevelFromCount(day.contributionCount);
        }
        
        // Calculate new level: original level + user clicks (each click advances one level)
        let newLevel = originalLevel + userClicks;
        
        // Cycle through levels: if we go beyond level 4, wrap back to original level
        if (newLevel > 4) {
          // Calculate how many full cycles we've done beyond level 4
          const cycles = Math.floor((newLevel - originalLevel) / 5);
          newLevel = originalLevel + ((newLevel - originalLevel) % 5);
          if (newLevel > 4) {
            newLevel = originalLevel;
          }
        }
        
        const newColor = CONTRIBUTION_LEVELS[newLevel].color;
        
        // Calculate appropriate contribution count for the new level
        // Use minimum commits needed for each level
        const levelToMinCommits = [0, 1, 4, 7, 10]; // Minimum commits for each level
        const newCount = levelToMinCommits[newLevel];
        
        return {
          ...day,
          contributionCount: newCount,
          color: newColor
        };
      })
    );
  }, []);

  const handleCellClick = useCallback((weekIndex: number, dayIndex: number) => {
    if (!contributions.length) return;

    const dayKey = `${weekIndex}-${dayIndex}`;
    
    setUserModifications(prev => {
      const newModifications = new Map(prev);
      const currentClicks = newModifications.get(dayKey) || 0;
      
      // Increment click count (each click adds 1 contribution)
      newModifications.set(dayKey, currentClicks + 1);
      
      // Update modified contributions based on new user modifications
      const newFinalContributions = calculateFinalContributions(contributions, newModifications);
      setModifiedContributions(newFinalContributions);
      
      return newModifications;
    });
  }, [contributions, calculateFinalContributions]);

  const generateCommitPlan = useCallback(() => {
    if (!contributions.length || !modifiedContributions.length) {
      setError('No contribution data available.');
      return;
    }

    const commitPlan: CommitPlan[] = [];

    // Generate commit plan based on user modifications (level changes)
    userModifications.forEach((userClicks, dayKey) => {
      if (userClicks > 0) {
        const [weekIndex, dayIndex] = dayKey.split('-').map(Number);
        const day = contributions[weekIndex]?.[dayIndex];
        
        if (day) {
          // Use color first, fallback to contribution count if color mapping fails
          let originalLevel = getColorLevel(day.color);
          if (originalLevel === 0 && day.contributionCount > 0) {
            originalLevel = getLevelFromCount(day.contributionCount);
          }
          // Calculate new level with same cycling logic as calculateFinalContributions
          let newLevel = originalLevel + userClicks;
          if (newLevel > 4) {
            const cycles = Math.floor((newLevel - originalLevel) / 5);
            newLevel = originalLevel + ((newLevel - originalLevel) % 5);
            if (newLevel > 4) {
              newLevel = originalLevel;
            }
          }
          
          // Calculate commits needed to reach the new level
          const levelToMinCommits = [0, 1, 4, 7, 10];
          const originalCount = day.contributionCount;
          const targetCount = levelToMinCommits[newLevel];
          const commitsNeeded = Math.max(0, targetCount - originalCount);
          
          if (commitsNeeded > 0) {
            commitPlan.push({
              date: day.date,
              commits: commitsNeeded
            });
          }
        }
      }
    });

    // Save to file
    const blob = new Blob([JSON.stringify(commitPlan, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'commit-plan.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    alert(`Generated commit plan with ${commitPlan.length} days requiring additional commits.`);
  }, [contributions, userModifications]);

  const TokenInputModal = () => {
    const [inputValue, setInputValue] = useState('');

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-github-bg border border-github-border rounded-lg p-6 max-w-md w-full mx-4">
          <h2 className="text-xl font-semibold mb-4">Enter GitHub Token</h2>
          <p className="text-github-text-secondary text-sm mb-4">
            Enter your GitHub personal access token (classic) with 'read:user' scope.
          </p>
          <input
            type="password"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
            className="w-full p-3 bg-github-bg border border-github-border rounded-md text-github-text font-mono text-sm mb-4 focus:outline-none focus:border-blue-500"
            autoFocus
          />
          <div className="flex gap-2">
            <button
              onClick={() => handleTokenSubmit(inputValue)}
              className="btn-primary flex-1"
              disabled={!inputValue.trim()}
            >
              Save Token
            </button>
            <button
              onClick={() => setShowTokenInput(false)}
              className="btn-secondary"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-github-bg text-github-text">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <header className="text-center mb-8">
          <h1 className="text-3xl font-bold mb-2">GitHub Contributions Editor</h1>
          <p className="text-github-text-secondary">
            Edit your GitHub contribution graph and generate commits to match your changes.
          </p>
        </header>

        {/* Control Panel */}
        <div className="flex flex-wrap gap-4 justify-center mb-8">
          <button
            onClick={() => setShowTokenInput(true)}
            className="btn-secondary"
          >
            {token ? 'Update Token' : 'Enter Token'}
          </button>
          
          <button
            onClick={fetchContributions}
            disabled={!token || loading}
            className="btn-primary"
          >
            {loading ? 'Fetching...' : 'Fetch Contributions'}
          </button>
          
          <button
            onClick={generateCommitPlan}
            disabled={!contributions.length}
            className="btn-primary"
          >
            Save Modifications
          </button>
        </div>

        {/* Error Display */}
        {error && (
          <div className="bg-red-900 border border-red-700 text-red-100 px-4 py-3 rounded-md mb-6 text-center">
            {error}
          </div>
        )}

        {/* Instructions */}
        {contributions.length > 0 && (
          <div className="bg-github-border bg-opacity-30 rounded-lg p-4 mb-6">
            <h3 className="font-semibold mb-2">How to use:</h3>
            <ul className="text-sm text-github-text-secondary space-y-1">
              <li>• <strong>Initial State:</strong> Shows your original GitHub contribution data mapped to levels 0-4</li>
              <li>• <strong>New State:</strong> Click any cell to advance to the next contribution level (0→1→2→3→4→0)</li>
              <li>• <strong>Dual State System:</strong> Each level represents a different contribution intensity</li>
              <li>• Modified cells will have a yellow border and show user click count</li>
              <li>• Click "Save Modifications" to download commit-plan.json</li>
              <li>• Run <code className="bg-github-bg px-1 rounded">npm run commit:graph</code> to execute the commits</li>
            </ul>
          </div>
        )}

        {/* Contribution Grid */}
        {contributions.length > 0 && (
          <div className="flex justify-center mb-8">
            <ContributionGrid
              contributions={contributions}
              modifiedContributions={modifiedContributions}
              onCellClick={handleCellClick}
            />
          </div>
        )}

        {/* Data Visualization Table */}
        {contributions.length > 0 && (
          <div className="bg-github-border bg-opacity-30 rounded-lg p-6">
            <h3 className="font-semibold mb-4 text-lg">GraphQL Data Visualization</h3>
            <div className="overflow-x-auto">
              <div className="max-h-96 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-github-bg">
                    <tr className="border-b border-github-border">
                      <th className="text-left p-2 font-medium">Date</th>
                      <th className="text-left p-2 font-medium">Initial State</th>
                      <th className="text-left p-2 font-medium">User Clicks</th>
                      <th className="text-left p-2 font-medium">New State</th>
                      <th className="text-left p-2 font-medium">Original Level</th>
                      <th className="text-left p-2 font-medium">New Level</th>
                      <th className="text-left p-2 font-medium">Color</th>
                      <th className="text-left p-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {contributions.flat().map((day, index) => {
                      const modifiedDay = modifiedContributions.flat()[index];
                      
                      // Calculate week and day indices for this flattened index
                      let weekIndex = 0;
                      let dayIndex = 0;
                      let currentIndex = 0;
                      
                      for (let w = 0; w < contributions.length; w++) {
                        for (let d = 0; d < contributions[w].length; d++) {
                          if (currentIndex === index) {
                            weekIndex = w;
                            dayIndex = d;
                            break;
                          }
                          currentIndex++;
                        }
                        if (currentIndex === index) break;
                      }
                      
                      const dayKey = `${weekIndex}-${dayIndex}`;
                      const userClicks = userModifications.get(dayKey) || 0;
                      const isModified = userClicks > 0;
                      // Use color first, fallback to contribution count if color mapping fails
                      let originalLevel = getColorLevel(day.color);
                      if (originalLevel === 0 && day.contributionCount > 0) {
                        originalLevel = getLevelFromCount(day.contributionCount);
                      }
                      const modifiedLevel = getColorLevel(modifiedDay?.color || day.color);
                      
                      return (
                        <tr key={`${day.date}-${index}`} className={`border-b border-github-border hover:bg-github-border hover:bg-opacity-20 ${isModified ? 'bg-yellow-900 bg-opacity-20' : ''}`}>
                          <td className="p-2 font-mono text-xs">{day.date}</td>
                          
                          {/* Initial State (Original GitHub Data) */}
                          <td className="p-2">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold">{day.contributionCount}</span>
                              <span className="text-xs text-gray-400">(GitHub)</span>
                            </div>
                          </td>
                          
                          {/* User Clicks */}
                          <td className="p-2">
                            <span className={`font-semibold ${
                              userClicks > 0 ? 'text-yellow-400' : 'text-gray-500'
                            }`}>
                              +{userClicks}
                            </span>
                          </td>
                          
                          {/* New State (Final Count) */}
                          <td className="p-2">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold">
                                {modifiedDay?.contributionCount || day.contributionCount}
                              </span>
                              {isModified && (
                                <span className="text-yellow-400 text-xs">
                                  (modified)
                                </span>
                              )}
                            </div>
                          </td>
                          
                          {/* Original Level */}
                          <td className="p-2">
                            <span className={`px-2 py-1 rounded text-xs font-medium ${
                              originalLevel === 0 ? 'bg-gray-700 text-gray-300' :
                              originalLevel === 1 ? 'bg-green-900 text-green-300' :
                              originalLevel === 2 ? 'bg-green-800 text-green-200' :
                              originalLevel === 3 ? 'bg-green-700 text-green-100' :
                              'bg-green-600 text-white'
                            }`}>
                              {originalLevel}
                            </span>
                          </td>
                          
                          {/* New Level */}
                          <td className="p-2">
                            <span className={`px-2 py-1 rounded text-xs font-medium ${
                              modifiedLevel === 0 ? 'bg-gray-700 text-gray-300' :
                              modifiedLevel === 1 ? 'bg-green-900 text-green-300' :
                              modifiedLevel === 2 ? 'bg-green-800 text-green-200' :
                              modifiedLevel === 3 ? 'bg-green-700 text-green-100' :
                              'bg-green-600 text-white'
                            }`}>
                              {modifiedLevel}
                            </span>
                          </td>
                          
                          {/* Color */}
                          <td className="p-2">
                            <div className="flex items-center gap-2">
                              <div 
                                className="w-4 h-4 rounded border border-github-border" 
                                style={{ backgroundColor: modifiedDay?.color || day.color }}
                              ></div>
                              <span className="font-mono text-xs">{modifiedDay?.color || day.color}</span>
                            </div>
                          </td>
                          
                          {/* Status */}
                          <td className="p-2">
                            {isModified ? (
                              <span className="px-2 py-1 bg-yellow-900 text-yellow-300 rounded text-xs font-medium">
                                Modified
                              </span>
                            ) : (
                              <span className="px-2 py-1 bg-gray-700 text-gray-300 rounded text-xs font-medium">
                                Original
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="mt-4 text-sm text-github-text-secondary">
              <p>📊 Total days: {contributions.flat().length}</p>
              <p>✏️ Modified days: {contributions.flat().filter((day, index) => {
                const modifiedDay = modifiedContributions.flat()[index];
                return day.contributionCount !== modifiedDay?.contributionCount;
              }).length}</p>
              <p>📈 Total original contributions: {contributions.flat().reduce((sum, day) => sum + day.contributionCount, 0)}</p>
              <p>🎯 Total modified contributions: {modifiedContributions.flat().reduce((sum, day) => sum + day.contributionCount, 0)}</p>
            </div>
          </div>
        )}

        {/* Empty State */}
        {!contributions.length && !loading && (
          <div className="text-center text-github-text-secondary py-12">
            <p className="text-lg mb-4">No contribution data loaded</p>
            <p>Enter your GitHub token and fetch your contributions to get started.</p>
          </div>
        )}
      </div>

      {/* Token Input Modal */}
      {showTokenInput && <TokenInputModal />}
    </div>
  );
}

export default App;