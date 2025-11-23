import React, { useState, useEffect } from 'react';
import { Play, RotateCcw, Plus, Minus, Zap } from 'lucide-react';

const DynamicDijkstraDemo = () => {
  // Graph from the paper's example (Figure 9)
  const initialGraph = {
    nodes: ['O', 'A', 'B', 'C', 'D', 'E', 'F', 'T'],
    edges: [
      { from: 'O', to: 'A', weight: 2, id: 'OA' },
      { from: 'O', to: 'C', weight: 4, id: 'OC' },
      { from: 'O', to: 'B', weight: 5, id: 'OB' },
      { from: 'A', to: 'B', weight: 2, id: 'AB' },
      { from: 'A', to: 'D', weight: 7, id: 'AD' },
      { from: 'A', to: 'F', weight: 12, id: 'AF' },
      { from: 'B', to: 'D', weight: 4, id: 'BD' },
      { from: 'B', to: 'E', weight: 3, id: 'BE' },
      { from: 'C', to: 'E', weight: 4, id: 'CE' },
      { from: 'D', to: 'T', weight: 5, id: 'DT' },
      { from: 'E', to: 'T', weight: 6, id: 'ET' },
      { from: 'F', to: 'T', weight: 3, id: 'FT' },
    ]
  };

  const [edges, setEdges] = useState(initialGraph.edges);
  const [priorityQueue, setPriorityQueue] = useState([]);
  const [time, setTime] = useState(0);
  const [distances, setDistances] = useState({});
  const [predecessors, setPredecessors] = useState({});
  const [isRunning, setIsRunning] = useState(false);
  const [currentStep, setCurrentStep] = useState('');
  const [history, setHistory] = useState([]);
  const [selectedEdge, setSelectedEdge] = useState(null);

  const nodePositions = {
    'O': { x: 50, y: 200 },
    'A': { x: 150, y: 100 },
    'B': { x: 150, y: 250 },
    'C': { x: 150, y: 350 },
    'D': { x: 300, y: 150 },
    'E': { x: 300, y: 300 },
    'F': { x: 250, y: 50 },
    'T': { x: 450, y: 200 },
  };

  const initializeDijkstra = () => {
    const dist = {};
    const pred = {};
    initialGraph.nodes.forEach(node => {
      dist[node] = node === 'O' ? 0 : Infinity;
      pred[node] = null;
    });
    setDistances(dist);
    setPredecessors(pred);
    setPriorityQueue([{ vertex: 'O', dist: 0, time: 0, pred: null }]);
    setTime(1);
    setHistory([{ time: 0, queue: [{ vertex: 'O', dist: 0, pred: null }], action: 'Initialize' }]);
    setCurrentStep('Initialized with source O');
  };

  const reset = () => {
    setEdges(initialGraph.edges);
    setPriorityQueue([]);
    setTime(0);
    setDistances({});
    setPredecessors({});
    setIsRunning(false);
    setCurrentStep('');
    setHistory([]);
    setSelectedEdge(null);
  };

  const stepDijkstra = () => {
    if (priorityQueue.length === 0) {
      setCurrentStep('Algorithm complete!');
      setIsRunning(false);
      return;
    }

    // Extract min from priority queue
    const current = priorityQueue.reduce((min, node) => 
      node.dist < min.dist ? node : min
    );
    
    let newQueue = priorityQueue.filter(n => n !== current);
    const currentEdges = edges.filter(e => e.from === current.vertex);
    
    const newDist = { ...distances };
    const newPred = { ...predecessors };

    currentEdges.forEach(edge => {
      const neighbor = edge.to;
      const alt = current.dist + edge.weight;
      
      if (alt < (newDist[neighbor] || Infinity)) {
        newDist[neighbor] = alt;
        newPred[neighbor] = current.vertex;
        
        // Remove old entry if exists and add new one
        newQueue = newQueue.filter(n => n.vertex !== neighbor);
        newQueue.push({ vertex: neighbor, dist: alt, time: time, pred: current.vertex });
      }
    });

    setPriorityQueue(newQueue);
    setDistances(newDist);
    setPredecessors(newPred);
    setTime(time + 1);
    setHistory([...history, { 
      time: time, 
      queue: [...newQueue], 
      action: `Processed ${current.vertex}, dist=${current.dist}` 
    }]);
    setCurrentStep(`Del_min: ${current.vertex} (dist=${current.dist})`);
  };

  const handleEdgeUpdate = (edgeId, change) => {
    const edge = edges.find(e => e.id === edgeId);
    if (!edge) return;

    const newWeight = Math.max(1, edge.weight + change);
    const oldWeight = edge.weight;
    const newEdges = edges.map(e => 
      e.id === edgeId ? { ...e, weight: newWeight } : e
    );
    
    setEdges(newEdges);
    
    // Retroactively update the priority queue and distances
    const newDist = { ...distances };
    const newPred = { ...predecessors };
    const newQueue = [...priorityQueue];
    
    // Check if this edge affects any current shortest paths
    const targetVertex = edge.to;
    const sourceVertex = edge.from;
    
    // If the target vertex's predecessor is the source vertex, recalculate
    if (newPred[targetVertex] === sourceVertex && newDist[sourceVertex] !== undefined && newDist[sourceVertex] !== Infinity) {
      const oldDistance = newDist[targetVertex];
      const newDistance = newDist[sourceVertex] + newWeight;
      
      if (newDistance !== oldDistance) {
        newDist[targetVertex] = newDistance;
        
        // Update or add to priority queue
        const queueIndex = newQueue.findIndex(q => q.vertex === targetVertex);
        if (queueIndex !== -1) {
          newQueue[queueIndex] = { ...newQueue[queueIndex], dist: newDistance };
        } else {
          // Vertex might have been processed, need to recalculate downstream
          newQueue.push({ vertex: targetVertex, dist: newDistance, time: time, pred: sourceVertex });
        }
        
        // Recursively update affected downstream vertices
        const updateDownstream = (vertex, newDist, newQueue) => {
          edges.forEach(e => {
            if (e.from === vertex && newPred[e.to] === vertex) {
              const updatedDist = newDist[vertex] + e.weight;
              if (updatedDist !== newDist[e.to]) {
                newDist[e.to] = updatedDist;
                const idx = newQueue.findIndex(q => q.vertex === e.to);
                if (idx !== -1) {
                  newQueue[idx] = { ...newQueue[idx], dist: updatedDist };
                }
                updateDownstream(e.to, newDist, newQueue);
              }
            }
          });
        };
        
        updateDownstream(targetVertex, newDist, newQueue);
      }
    }
    
    setDistances(newDist);
    setPredecessors(newPred);
    setPriorityQueue(newQueue);
    setCurrentStep(`Updated ${edgeId}: weight ${oldWeight} → ${newWeight}. Paths recalculated!`);
  };

  useEffect(() => {
    if (isRunning && priorityQueue.length > 0) {
      const timer = setTimeout(stepDijkstra, 1000);
      return () => clearTimeout(timer);
    }
  }, [isRunning, priorityQueue]);

  return (
    <div className="w-full h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-6">
      <div className="max-w-7xl mx-auto bg-white rounded-xl shadow-2xl p-6">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">Dynamic Dijkstra Algorithm Demo</h1>
        <p className="text-gray-600 mb-4">Interactive visualization of dynamizing Dijkstra with retroactive priority queue</p>
        
        <div className="grid grid-cols-3 gap-4 mb-4">
          <div className="col-span-2">
            {/* Graph Visualization */}
            <div className="bg-gray-50 rounded-lg p-4 border-2 border-gray-200">
              <h3 className="text-lg font-semibold mb-2">Graph Visualization</h3>
              <svg width="100%" height="450" viewBox="0 0 500 400">
                {/* Draw edges */}
                {edges.map(edge => {
                  const from = nodePositions[edge.from];
                  const to = nodePositions[edge.to];
                  const isInPath = predecessors[edge.to] === edge.from;
                  
                  return (
                    <g key={edge.id}>
                      <line
                        x1={from.x}
                        y1={from.y}
                        x2={to.x}
                        y2={to.y}
                        stroke={isInPath ? '#3b82f6' : '#d1d5db'}
                        strokeWidth={isInPath ? 3 : 2}
                        markerEnd="url(#arrowhead)"
                      />
                      <text
                        x={(from.x + to.x) / 2}
                        y={(from.y + to.y) / 2 - 10}
                        fill="#1f2937"
                        fontSize="14"
                        fontWeight="bold"
                        className="cursor-pointer"
                        onClick={() => setSelectedEdge(edge.id)}
                      >
                        {edge.weight}
                      </text>
                    </g>
                  );
                })}
                
                {/* Arrow marker */}
                <defs>
                  <marker id="arrowhead" markerWidth="10" markerHeight="10" refX="9" refY="3" orient="auto">
                    <polygon points="0 0, 10 3, 0 6" fill="#d1d5db" />
                  </marker>
                </defs>
                
                {/* Draw nodes */}
                {initialGraph.nodes.map(node => {
                  const pos = nodePositions[node];
                  const dist = distances[node];
                  const isInQueue = priorityQueue.some(q => q.vertex === node);
                  
                  return (
                    <g key={node}>
                      <circle
                        cx={pos.x}
                        cy={pos.y}
                        r="25"
                        fill={node === 'O' ? '#10b981' : isInQueue ? '#fbbf24' : '#e5e7eb'}
                        stroke="#1f2937"
                        strokeWidth="2"
                      />
                      <text
                        x={pos.x}
                        y={pos.y}
                        textAnchor="middle"
                        dy="5"
                        fontSize="18"
                        fontWeight="bold"
                        fill="#1f2937"
                      >
                        {node}
                      </text>
                      <text
                        x={pos.x}
                        y={pos.y + 40}
                        textAnchor="middle"
                        fontSize="12"
                        fill="#4b5563"
                      >
                        d={dist === Infinity ? '∞' : dist}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
          
          <div className="space-y-4">
            {/* Controls */}
            <div className="bg-gray-50 rounded-lg p-4 border-2 border-gray-200">
              <h3 className="text-lg font-semibold mb-3">Controls</h3>
              <div className="space-y-2">
                <button
                  onClick={initializeDijkstra}
                  disabled={priorityQueue.length > 0}
                  className="w-full bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600 disabled:bg-gray-300 flex items-center justify-center gap-2"
                >
                  <Zap size={16} /> Initialize
                </button>
                <button
                  onClick={() => setIsRunning(!isRunning)}
                  disabled={priorityQueue.length === 0}
                  className="w-full bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 disabled:bg-gray-300 flex items-center justify-center gap-2"
                >
                  <Play size={16} /> {isRunning ? 'Pause' : 'Run'}
                </button>
                <button
                  onClick={stepDijkstra}
                  disabled={priorityQueue.length === 0 || isRunning}
                  className="w-full bg-indigo-500 text-white px-4 py-2 rounded hover:bg-indigo-600 disabled:bg-gray-300"
                >
                  Step Forward
                </button>
                <button
                  onClick={reset}
                  className="w-full bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600 flex items-center justify-center gap-2"
                >
                  <RotateCcw size={16} /> Reset
                </button>
              </div>
              
              <div className="mt-4 p-3 bg-blue-50 rounded border border-blue-200">
                <p className="text-sm font-semibold text-blue-800">Time: {time}</p>
                <p className="text-sm text-blue-700 mt-1">{currentStep}</p>
              </div>
            </div>
            
            {/* Edge Update Controls */}
            {selectedEdge && (
              <div className="bg-yellow-50 rounded-lg p-4 border-2 border-yellow-300">
                <h3 className="text-lg font-semibold mb-2">Update Edge {selectedEdge}</h3>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleEdgeUpdate(selectedEdge, -1)}
                    className="flex-1 bg-yellow-500 text-white px-3 py-2 rounded hover:bg-yellow-600 flex items-center justify-center gap-1"
                  >
                    <Minus size={16} /> Decrease
                  </button>
                  <button
                    onClick={() => handleEdgeUpdate(selectedEdge, 1)}
                    className="flex-1 bg-yellow-500 text-white px-3 py-2 rounded hover:bg-yellow-600 flex items-center justify-center gap-1"
                  >
                    <Plus size={16} /> Increase
                  </button>
                </div>
                <button
                  onClick={() => setSelectedEdge(null)}
                  className="w-full mt-2 text-sm text-gray-600 hover:text-gray-800"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
        
        {/* Retroactive Priority Queue */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-gray-50 rounded-lg p-4 border-2 border-gray-200">
            <h3 className="text-lg font-semibold mb-2">Retroactive Priority Queue</h3>
            <div className="space-y-1 max-h-40 overflow-y-auto">
              {priorityQueue.length === 0 ? (
                <p className="text-gray-500 text-sm">Queue is empty</p>
              ) : (
                priorityQueue
                  .sort((a, b) => a.dist - b.dist)
                  .map((entry, idx) => (
                    <div key={idx} className="bg-white p-2 rounded border border-gray-300 text-sm">
                      <span className="font-semibold">{entry.vertex}</span>: dist={entry.dist}, 
                      pred={entry.pred || 'nil'}, t={entry.time}
                    </div>
                  ))
              )}
            </div>
          </div>
          
          <div className="bg-gray-50 rounded-lg p-4 border-2 border-gray-200">
            <h3 className="text-lg font-semibold mb-2">Operation History</h3>
            <div className="space-y-1 max-h-40 overflow-y-auto">
              {history.slice(-5).reverse().map((h, idx) => (
                <div key={idx} className="bg-white p-2 rounded border border-gray-300 text-sm">
                  <span className="font-semibold">t={h.time}:</span> {h.action}
                </div>
              ))}
            </div>
          </div>
        </div>
        
        <div className="mt-4 text-xs text-gray-600 space-y-1">
          <p><span className="font-semibold">Legend:</span> Green=Source, Yellow=In Queue, Blue edges=Shortest Path</p>
          <p><span className="font-semibold">Instructions:</span> Click Initialize → Run to see algorithm. Click edge weights to update dynamically!</p>
        </div>
      </div>
    </div>
  );
};

export default DynamicDijkstraDemo;