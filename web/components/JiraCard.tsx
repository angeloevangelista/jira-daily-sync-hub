
import React from 'react';
import { JiraIssue } from '../types';

interface JiraCardProps {
  issue: JiraIssue;
  isHighlighted: boolean;
}

export const JiraCard: React.FC<JiraCardProps> = ({ issue, isHighlighted }) => {
  return (
    <div 
      className={`bg-white rounded-lg shadow-sm border-l-4 p-4 mb-3 transition-all duration-300 transform ${
        isHighlighted 
          ? 'border-blue-600 scale-105 shadow-md ring-2 ring-blue-100' 
          : 'border-gray-200'
      }`}
    >
      <div className="flex justify-between items-start mb-2">
        <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">{issue.key}</span>
        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
          issue.status === 'Done' ? 'bg-green-100 text-green-700' :
          issue.status === 'In Progress' ? 'bg-blue-100 text-blue-700' :
          'bg-gray-100 text-gray-700'
        }`}>
          {issue.status}
        </span>
      </div>
      <h3 className="text-sm font-semibold text-gray-800 mb-4 line-clamp-2">{issue.summary}</h3>
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-2">
          {issue.assigneeAvatar && (
            <img src={issue.assigneeAvatar} alt={issue.assignee} className="w-6 h-6 rounded-full" />
          )}
          <span className="text-xs text-gray-600 font-medium">{issue.assignee}</span>
        </div>
        <div className="flex items-center text-xs text-gray-400">
           <i className="fa-solid fa-flag mr-1"></i>
           {issue.priority}
        </div>
      </div>
    </div>
  );
};
