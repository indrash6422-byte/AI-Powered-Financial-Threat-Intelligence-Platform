import React, { useState } from 'react';
import { Network, ShieldAlert } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export default function NetworkGraphCanvas({ graphData, onNodeSelect }) {
  const [hoveredNode, setHoveredNode] = useState(null);
  const { isDark } = useTheme();

  if (!graphData || !graphData.nodes || graphData.nodes.length === 0) {
    return (
      <div className="h-80 flex flex-col items-center justify-center border border-dashed border-slate-300 dark:border-gray-800 rounded-xl text-slate-400 dark:text-gray-500">
        <Network className="h-10 w-10 mb-2 opacity-40" />
        <p className="text-sm">No network graph relationships loaded for this entity.</p>
      </div>
    );
  }

  const { nodes, edges, suspicious_clusters } = graphData;

  // Compute circular/radial layout positions
  const width = 700;
  const height = 450;
  const centerX = width / 2;
  const centerY = height / 2;
  const radius = 175;

  const nodePositions = {};
  nodes.forEach((node, idx) => {
    if (node.is_current) {
      nodePositions[node.id] = { x: centerX, y: centerY };
    } else {
      const angle = (idx / nodes.length) * 2 * Math.PI;
      const r = node.type === 'ACCOUNT' ? radius * 0.55 : radius;
      nodePositions[node.id] = {
        x: centerX + r * Math.cos(angle),
        y: centerY + r * Math.sin(angle)
      };
    }
  });

  const getNodeColor = (node) => {
    if (node.risk === 'HIGH') return '#EF4444'; // Red
    switch (node.type) {
      case 'ACCOUNT': return '#2563EB';      // Blue
      case 'DEVICE': return '#9333EA';       // Purple
      case 'TRANSACTION': return '#F59E0B';  // Amber
      case 'BENEFICIARY': return '#0891B2';  // Cyan
      case 'LOCATION': return '#10B981';     // Emerald
      default: return '#64748B';
    }
  };

  return (
    <div className="space-y-4">
      {/* Cluster Warnings if multi-account shared device */}
      {suspicious_clusters && suspicious_clusters.length > 0 && (
        <div className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/80 rounded-xl p-3 flex items-start space-x-3 text-xs text-red-800 dark:text-red-200">
          <ShieldAlert className="h-5 w-5 text-red-500 dark:text-red-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold uppercase tracking-wider text-red-700 dark:text-red-300">Suspicious Network Cluster Detected:</span>
            {suspicious_clusters.map((c, i) => (
              <p key={i} className="mt-1 text-red-700 dark:text-red-300/90 font-mono">
                • {c.device_id} is linked to multiple accounts: {c.shared_accounts.join(', ')} ({c.reason})
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Interactive SVG Canvas */}
      <div className="relative border border-slate-200 dark:border-gray-800 rounded-xl bg-slate-50/70 dark:bg-gray-950/80 overflow-hidden shadow-inner flex items-center justify-center">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto max-h-[460px]">
          {/* Edge lines */}
          {edges.map((edge, idx) => {
            const src = nodePositions[edge.source];
            const tgt = nodePositions[edge.target];
            if (!src || !tgt) return null;
            return (
              <line
                key={idx}
                x1={src.x}
                y1={src.y}
                x2={tgt.x}
                y2={tgt.y}
                stroke={isDark ? '#374151' : '#CBD5E1'}
                strokeWidth="1.5"
                strokeDasharray={edge.relation === 'GEO_PRESENCE' ? '4,4' : 'none'}
                opacity={isDark ? '0.75' : '0.9'}
              />
            );
          })}

          {/* Nodes */}
          {nodes.map((node) => {
            const pos = nodePositions[node.id];
            if (!pos) return null;
            const color = getNodeColor(node);
            const isHovered = hoveredNode?.id === node.id;
            const isTarget = node.is_current;

            return (
              <g
                key={node.id}
                className="cursor-pointer transition-transform duration-200"
                onMouseEnter={() => setHoveredNode(node)}
                onMouseLeave={() => setHoveredNode(null)}
                onClick={() => onNodeSelect && onNodeSelect(node)}
              >
                {/* Glow ring if high risk or target */}
                {(isTarget || node.risk === 'HIGH') && (
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={isTarget ? 24 : 18}
                    fill="none"
                    stroke={color}
                    strokeWidth="2"
                    opacity="0.5"
                    className="animate-ping"
                  />
                )}

                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={isTarget ? 18 : isHovered ? 15 : 12}
                  fill={color}
                  stroke={isDark ? '#111827' : '#FFFFFF'}
                  strokeWidth="2.5"
                  className="shadow-sm"
                />

                {/* Node Label */}
                <text
                  x={pos.x}
                  y={pos.y + 24}
                  textAnchor="middle"
                  fill={isDark ? '#9CA3AF' : '#475569'}
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight="500"
                  className="pointer-events-none select-none"
                >
                  {node.label && node.label.length > 18 ? node.label.substring(0, 16) + '...' : node.label}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Floating Tooltip */}
        {hoveredNode && (
          <div className="absolute top-4 right-4 bg-white/95 dark:bg-gray-900/95 border border-slate-200 dark:border-gray-700 rounded-lg p-3 text-xs shadow-xl backdrop-blur-md max-w-xs pointer-events-none">
            <div className="flex items-center space-x-1.5 mb-1">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: getNodeColor(hoveredNode) }} />
              <span className="font-semibold text-slate-900 dark:text-white uppercase">{hoveredNode.type}</span>
            </div>
            <p className="text-slate-600 dark:text-gray-300 font-mono text-[11px] break-all">{hoveredNode.id}</p>
            <div className="mt-2 text-slate-500 dark:text-gray-400 flex justify-between">
              <span>Risk Level:</span>
              <span className={`font-bold ${hoveredNode.risk === 'HIGH' ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                {hoveredNode.risk}
              </span>
            </div>
            {hoveredNode.centrality !== undefined && (
              <div className="text-slate-500 dark:text-gray-400 flex justify-between">
                <span>Centrality:</span>
                <span className="text-blue-600 dark:text-blue-400 font-mono">{hoveredNode.centrality}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-slate-600 dark:text-gray-400 font-mono pt-1">
        <div className="flex items-center space-x-1.5"><span className="h-2.5 w-2.5 rounded-full bg-blue-600" /><span>Account</span></div>
        <div className="flex items-center space-x-1.5"><span className="h-2.5 w-2.5 rounded-full bg-purple-600" /><span>Device</span></div>
        <div className="flex items-center space-x-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" /><span>Transaction</span></div>
        <div className="flex items-center space-x-1.5"><span className="h-2.5 w-2.5 rounded-full bg-cyan-600" /><span>Beneficiary</span></div>
        <div className="flex items-center space-x-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /><span>Location</span></div>
        <div className="flex items-center space-x-1.5"><span className="h-2.5 w-2.5 rounded-full bg-red-500" /><span>High Risk</span></div>
      </div>
    </div>
  );
}
