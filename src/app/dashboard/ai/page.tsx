/**
 * AI Dashboard - Interface React para gerenciar AI System
 * 
 * Features:
 * - Seleção de modelo com recomendação automática
 * - Visualização de custos em tempo real
 * - Health check de providers
 * - Comparação de modelos
 * - Histórico de chamadas
 */

'use client';

import { useState, useEffect } from 'react';

export default function AIDashboard() {
  const [models, setModels] = useState<any[]>([]);
  const [health, setHealth] = useState<Record<string, boolean>>({});
  const [costs, setCosts] = useState<any>(null);
  const [selectedModel, setSelectedModel] = useState('');
  const [prompt, setPrompt] = useState('');
  const [response, setResponse] = useState('');
  const [loading, setLoading] = useState(false);
  const [recommendation, setRecommendation] = useState<any>(null);

  // Carrega dados iniciais
  useEffect(() => {
    loadModels();
    loadHealth();
    loadCosts();
  }, []);

  const loadModels = async () => {
    const res = await fetch('/api/ai/models');
    const data = await res.json();
    setModels(data.models || []);
  };

  const loadHealth = async () => {
    const res = await fetch('/api/ai/health');
    const data = await res.json();
    setHealth(data.providers || {});
  };

  const loadCosts = async () => {
    const res = await fetch('/api/ai/costs');
    const data = await res.json();
    setCosts(data);
  };

  const getRecommendation = async () => {
    if (!prompt) return;

    const res = await fetch('/api/ai/recommend-model', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
    });

    const data = await res.json();
    if (data.ok) {
      setRecommendation(data.recommendation);
      setSelectedModel(data.recommendation.model);
    }
  };

  const executePrompt = async () => {
    if (!prompt || !selectedModel) return;

    setLoading(true);
    setResponse('');

    try {
      const res = await fetch('/api/ai/chat-v2', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: selectedModel,
          messages: [{ role: 'user', content: prompt }],
        }),
      });

      const data = await res.json();

      if (data.ok) {
        setResponse(data.content);
        loadCosts(); // Atualiza custos
      } else {
        setResponse(`Error: ${data.error}`);
      }
    } finally {
      setLoading(false);
    }
  };

  const compareModels = async () => {
    if (!prompt) return;

    setLoading(true);

    try {
      const res = await fetch('/api/ai/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          auto: true,
          count: 3,
        }),
      });

      const data = await res.json();

      if (data.ok) {
        // Mostra markdown do relatório
        setResponse(data.markdown);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-4xl font-bold text-gray-900">AI Dashboard</h1>
          <p className="text-gray-600 mt-2">
            Unified AI Provider System - Manage all models in one place
          </p>
        </div>

        {/* Health Status */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-4">Provider Health</h2>
          <div className="grid grid-cols-4 gap-4">
            {Object.entries(health).map(([provider, isHealthy]) => (
              <div
                key={provider}
                className={`p-4 rounded-lg ${
                  isHealthy ? 'bg-green-50' : 'bg-red-50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`w-3 h-3 rounded-full ${
                      isHealthy ? 'bg-green-500' : 'bg-red-500'
                    }`}
                  />
                  <span className="font-medium capitalize">{provider}</span>
                </div>
                <p className="text-sm text-gray-600 mt-1">
                  {isHealthy ? 'Operational' : 'Offline'}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Costs */}
        {costs && (
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold mb-4">Cost Tracking</h2>
            <div className="grid grid-cols-3 gap-4">
              <div className="p-4 bg-blue-50 rounded-lg">
                <p className="text-sm text-gray-600">Total Cost</p>
                <p className="text-2xl font-bold text-blue-600">
                  ${costs.totalCost?.toFixed(4) || '0.0000'}
                </p>
              </div>
              <div className="p-4 bg-purple-50 rounded-lg">
                <p className="text-sm text-gray-600">Total Calls</p>
                <p className="text-2xl font-bold text-purple-600">
                  {costs.entries || 0}
                </p>
              </div>
              <div className="p-4 bg-green-50 rounded-lg">
                <p className="text-sm text-gray-600">Avg Cost/Call</p>
                <p className="text-2xl font-bold text-green-600">
                  $
                  {costs.entries > 0
                    ? (costs.totalCost / costs.entries).toFixed(6)
                    : '0.000000'}
                </p>
              </div>
            </div>

            {costs.byProvider && (
              <div className="mt-4">
                <p className="text-sm font-medium text-gray-700 mb-2">
                  By Provider:
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {Object.entries(costs.byProvider).map(([provider, cost]: [string, any]) => (
                    <div key={provider} className="text-sm">
                      <span className="capitalize">{provider}:</span>{' '}
                      <span className="font-mono">${cost.toFixed(4)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Main Interface */}
        <div className="grid grid-cols-3 gap-8">
          {/* Input */}
          <div className="col-span-2 space-y-4">
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-semibold mb-4">Try AI Models</h2>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Your Prompt
                  </label>
                  <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    className="w-full h-32 p-3 border rounded-lg resize-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Enter your prompt here..."
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={getRecommendation}
                    disabled={!prompt}
                    className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    🎯 Get Recommendation
                  </button>

                  <button
                    onClick={compareModels}
                    disabled={!prompt || loading}
                    className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    📊 Compare Models
                  </button>
                </div>

                {recommendation && (
                  <div className="p-4 bg-purple-50 rounded-lg border border-purple-200">
                    <p className="text-sm font-medium text-purple-900">
                      Recommended Model
                    </p>
                    <p className="text-lg font-bold text-purple-700 mt-1">
                      {recommendation.model}
                    </p>
                    <p className="text-sm text-purple-600 mt-1">
                      {recommendation.reason}
                    </p>
                    {recommendation.estimatedCost !== undefined && (
                      <p className="text-sm text-purple-600 mt-1">
                        Est. cost: ${recommendation.estimatedCost.toFixed(6)}
                      </p>
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select Model
                  </label>
                  <select
                    value={selectedModel}
                    onChange={(e) => setSelectedModel(e.target.value)}
                    className="w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">-- Select a model --</option>
                    {models.map((model) => (
                      <option key={model.id} value={model.id}>
                        {model.name} ({model.provider})
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  onClick={executePrompt}
                  disabled={!prompt || !selectedModel || loading}
                  className="w-full py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? '⏳ Processing...' : '🚀 Execute'}
                </button>
              </div>
            </div>

            {/* Response */}
            {response && (
              <div className="bg-white rounded-lg shadow p-6">
                <h2 className="text-xl font-semibold mb-4">Response</h2>
                <div className="p-4 bg-gray-50 rounded-lg whitespace-pre-wrap font-mono text-sm">
                  {response}
                </div>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="font-semibold mb-3">Available Models</h3>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {models.map((model) => (
                  <div
                    key={model.id}
                    className="p-3 bg-gray-50 rounded-lg hover:bg-gray-100 cursor-pointer"
                    onClick={() => setSelectedModel(model.id)}
                  >
                    <p className="font-medium text-sm">{model.name}</p>
                    <p className="text-xs text-gray-600 capitalize">
                      {model.provider}
                    </p>
                    {model.pricing && (
                      <p className="text-xs text-gray-500 mt-1">
                        ${model.pricing.inputPerMillion.toFixed(2)}/M input
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="font-semibold mb-3">Quick Stats</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Total Models:</span>
                  <span className="font-mono">{models.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Providers:</span>
                  <span className="font-mono">
                    {Object.keys(health).length}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Healthy:</span>
                  <span className="font-mono text-green-600">
                    {Object.values(health).filter(Boolean).length}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
