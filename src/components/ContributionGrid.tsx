import React from 'react';
import { ContributionDay } from '../utils/github';
import { getColorLevel, getColorClassName, getNextLevel, getLevelFromCount } from '../utils/colors';

interface ContributionGridProps {
  contributions: ContributionDay[][];
  modifiedContributions: ContributionDay[][];
  onCellClick: (weekIndex: number, dayIndex: number) => void;
}

const ContributionGrid: React.FC<ContributionGridProps> = ({
  contributions,
  modifiedContributions,
  onCellClick
}) => {
  const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Flatten the 2D array for table display while maintaining week/day structure
  const flattenedData = modifiedContributions.flatMap((week, weekIndex) =>
    week.map((day, dayIndex) => {
      const originalDay = contributions[weekIndex]?.[dayIndex];
      // Use color first, fallback to contribution count if color mapping fails
      let currentLevel = getColorLevel(day.color);
      if (currentLevel === 0 && day.contributionCount > 0) {
        currentLevel = getLevelFromCount(day.contributionCount);
      }
      const isModified = originalDay && day.color !== originalDay.color;
      
      return {
        weekIndex,
        dayIndex,
        day,
        originalDay,
        currentLevel,
        isModified,
        date: new Date(day.date),
        dayOfWeek: dayLabels[new Date(day.date).getDay()]
      };
    })
  );

  // Group data by weeks for table rows
  const weekRows = [];
  for (let i = 0; i < modifiedContributions.length; i++) {
    const weekData = flattenedData.filter(item => item.weekIndex === i);
    if (weekData.length > 0) {
      weekRows.push(weekData);
    }
  }

  // Get month headers
  const getMonthHeaders = () => {
    const headers: { month: string; weekIndex: number; span: number }[] = [];
    let currentMonth = -1;
    let span = 0;
    
    modifiedContributions.forEach((week, weekIndex) => {
      if (week.length > 0) {
        const month = new Date(week[0].date).getMonth();
        if (month !== currentMonth) {
          if (currentMonth !== -1) {
            headers[headers.length - 1].span = span;
          }
          headers.push({ month: monthLabels[month], weekIndex, span: 1 });
          currentMonth = month;
          span = 1;
        } else {
          span++;
        }
      }
    });
    
    if (headers.length > 0) {
      headers[headers.length - 1].span = span;
    }
    
    return headers;
  };

  const monthHeaders = getMonthHeaders();

  return (
    <div className="contribution-graph">
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <table className="w-full">
          {/* Month headers */}
          <thead>
            <tr className="bg-gray-50">
              <th className="px-2 py-1 text-xs font-medium text-gray-500 text-left w-12">Day</th>
              {monthHeaders.map(({ month, weekIndex, span }) => (
                <th
                  key={`${month}-${weekIndex}`}
                  colSpan={span}
                  className="px-1 py-1 text-xs font-medium text-gray-500 text-center border-l border-gray-200"
                >
                  {month}
                </th>
              ))}
            </tr>
          </thead>
          
          {/* Day rows */}
          <tbody>
            {dayLabels.map((dayLabel, dayOfWeekIndex) => {
              // Get all days for this day of week across all weeks
              const dayRowData = flattenedData.filter(item => 
                new Date(item.day.date).getDay() === dayOfWeekIndex
              ).sort((a, b) => a.weekIndex - b.weekIndex);
              
              return (
                <tr key={dayLabel} className="border-t border-gray-100">
                  <td className="px-2 py-1 text-xs text-gray-500 font-mono bg-gray-50 border-r border-gray-200">
                    {dayOfWeekIndex % 2 === 1 ? dayLabel : ''}
                  </td>
                  {dayRowData.map((item) => (
                    <td key={`${item.weekIndex}-${item.dayIndex}`} className="p-0.5 border-l border-gray-100">
                      <div
                        className={`w-3 h-3 rounded-sm cursor-pointer transition-all hover:scale-110 ${
                          getColorClassName(item.currentLevel)
                        } ${
                          item.isModified ? 'ring-1 ring-yellow-400 ring-offset-1' : ''
                        }`}
                        onClick={() => onCellClick(item.weekIndex, item.dayIndex)}
                        title={`${item.day.date}: ${item.day.contributionCount} contributions${
                          item.isModified ? ' (modified)' : ''
                        }`}
                      />
                    </td>
                  ))}
                  {/* Fill empty cells if needed */}
                  {Array.from({ length: Math.max(0, modifiedContributions.length - dayRowData.length) }).map((_, index) => (
                    <td key={`empty-${dayOfWeekIndex}-${index}`} className="p-0.5 border-l border-gray-100">
                      <div className="w-3 h-3" />
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Legend */}
      <div className="flex items-center justify-end mt-4 text-xs text-github-text-secondary">
        <span className="mr-2">Less</span>
        <div className="flex gap-1">
          {[0, 1, 2, 3, 4].map(level => (
            <div
              key={level}
              className={`w-3 h-3 rounded-sm ${getColorClassName(level)}`}
            />
          ))}
        </div>
        <span className="ml-2">More</span>
      </div>
    </div>
  );
};

export default ContributionGrid;