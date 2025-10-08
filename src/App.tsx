import React, { useState, useCallback, useEffect } from 'react';
import styled from 'styled-components';
import Canvas from './components/Canvas';
import boardItemsData from './data/boardItems.json';

const AppContainer = styled.div`
  width: 100vw;
  height: 100vh;
  display: flex;
  background-color: #f5f5f5;
`;

function App() {
  const [items, setItems] = useState([]);
  const [selectedItemId, setSelectedItemId] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Load items from both backend API and static data
  useEffect(() => {
    const loadItemsFromBothSources = async () => {
      try {
        setIsLoading(true);
        
        // Start with static data from src/data/boardItems.json
        let allItems = [...boardItemsData];
        console.log('📁 Loaded static items:', boardItemsData.length, 'items');
        
        // Try to load additional items from backend API
        try {
          const response = await fetch('http://localhost:3001/api/board-items');
          if (response.ok) {
            const apiItems = await response.json();
            console.log('🌐 Loaded API items:', apiItems.length, 'items');
            
            // Merge API items with static items, avoiding duplicates
            const staticIds = new Set(boardItemsData.map(item => item.id));
            const uniqueApiItems = apiItems.filter(item => !staticIds.has(item.id));
            
            allItems = [...boardItemsData, ...uniqueApiItems];
            console.log('✅ Combined items:', allItems.length, 'total items');
          } else {
            console.log('⚠️ API not available, using only static data');
          }
        } catch (apiError) {
          console.log('⚠️ API not available, using only static data:', apiError.message);
        }
        
        setItems(allItems);
      } catch (error) {
        console.error('❌ Error loading items:', error);
        setItems(boardItemsData);
      } finally {
        setIsLoading(false);
      }
    };

    loadItemsFromBothSources();
  }, []);

  // Note: Items are now managed by the backend API, no localStorage needed

  const addItem = useCallback((type) => {
    const newItem = {
      id: `item-${Date.now()}`,
      type,
      x: Math.random() * 2000 + 1000,
      y: Math.random() * 2000 + 1000,
      width: type === 'text' ? 200 : type === 'ehr' ? 550 : 150,
      height: type === 'text' ? 100 : type === 'ehr' ? 450 : 150,
      content: type === 'text' ? 'Double click to edit' : type === 'ehr' ? 'EHR Data' : '',
      color: type === 'sticky' ? '#ffeb3b' : type === 'ehr' ? '#e8f5e8' : '#2196f3',
      rotation: 0,
      ehrData: type === 'ehr' ? {
        encounter_id: "EHR_2015_08_10_001",
        patient: {
          id: "P001",
          name: "John McAllister",
          age: 53,
          sex: "Male",
          occupation: "Retired carpenter"
        },
        encounter_metadata: {
          date: "2015-08-10",
          time: "11:00",
          type: "Outpatient",
          clinician: "Dr. Elizabeth Hayes",
          specialty: "Rheumatology"
        },
        chief_complaint: "Bilateral joint pain and swelling.",
        sections: {
          history_of_present_illness: {
            summary: "6-month history of progressive, symmetrical joint pain and swelling in hands and feet, worse in morning (>1h stiffness), with fatigue.",
            details: "Patient reports fatigue impacting daily activities, limited relief with NSAIDs, no fever or systemic symptoms."
          },
          impression: {
            working_diagnosis: "Seropositive Rheumatoid Arthritis (RA), active disease",
            differential_diagnoses: [
              "Psoriatic Arthritis",
              "Systemic Lupus Erythematosus",
              "Crystal Arthropathy"
            ]
          }
        }
      } : null,
    };
    setItems(prev => [...prev, newItem]);
  }, []);

  const updateItem = useCallback((id, updates) => {
    setItems(prev => prev.map(item =>
      item.id === id ? { ...item, ...updates } : item
    ));
    
    // If height was updated, sync to backend
    if (updates.height !== undefined) {
      fetch(`http://localhost:3001/api/board-items/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ height: updates.height })
      }).catch(() => {});
    }
  }, []);

  const deleteItem = useCallback((id) => {
    setItems(prev => prev.filter(item => item.id !== id));
    if (selectedItemId === id) {
      setSelectedItemId(null);
    }
  }, [selectedItemId]);

  const focusOnItem = useCallback((itemId) => {
    setSelectedItemId(itemId);
  }, []);

  const resetBoard = useCallback(async () => {
    try {
      // Reset to both static data and API data
      let allItems = [...boardItemsData];
      
      try {
        const response = await fetch('http://localhost:3001/api/board-items');
        if (response.ok) {
          const apiItems = await response.json();
          const staticIds = new Set(boardItemsData.map(item => item.id));
          const uniqueApiItems = apiItems.filter(item => !staticIds.has(item.id));
          allItems = [...boardItemsData, ...uniqueApiItems];
          console.log('✅ Board reset with combined data:', allItems.length, 'items');
        } else {
          console.log('⚠️ API not available for reset, using only static data');
        }
      } catch (apiError) {
        console.log('⚠️ API not available for reset, using only static data');
      }
      
      setItems(allItems);
      setSelectedItemId(null);
    } catch (error) {
      console.error('❌ Error resetting board:', error);
      setItems(boardItemsData);
      setSelectedItemId(null);
    }
  }, []);

  // Handle focus requests from POST requests (simulated)
  const handleFocusRequest = useCallback((request) => {
    console.log('🎯 Focus request received:', request);
    const item = items.find(i => i.id === request.objectId);
    if (item) {
      console.log('✅ Item found, focusing:', item.id);
      // First select the item
      focusOnItem(request.objectId);
      // Then center the viewport on it (using default settings from Canvas component)
      if ((window as any).centerOnItem) {
        console.log('🚀 Calling centerOnItem with:', request.objectId);
        (window as any).centerOnItem(request.objectId, 0.8, 3000);
      } else {
        console.error('❌ centerOnItem function not available on window');
      }
    } else {
      console.error('❌ Item not found:', request.objectId);
    }
  }, [items, focusOnItem]);

  // Sync dynamic heights for agent and todo items
  useEffect(() => {
    const syncDynamicHeights = () => {
      items.forEach(item => {
        if ((item.type === 'agent' || item.type === 'todo') && item.id) {
          // Check if the item has a DOM element and measure its actual height
          const element = document.querySelector(`[data-item-id="${item.id}"]`);
          if (element) {
            const actualHeight = element.scrollHeight;
            const storedHeight = item.height;
            
            // If actual height differs significantly from stored height, update it
            if (Math.abs(actualHeight - storedHeight) > 10) {
              console.log(`📏 Syncing height for ${item.id}: ${storedHeight}px -> ${actualHeight}px`);
              updateItem(item.id, { height: actualHeight });
            }
          }
        }
      });
    };

    // Sync heights after items are rendered
    const timeoutId = setTimeout(syncDynamicHeights, 100);
    return () => clearTimeout(timeoutId);
  }, [items, updateItem]);

  // Connect to backend SSE to receive focus events
  useEffect(() => {
    let es: EventSource | null = null;
    try {
      // Connect directly to the backend SSE endpoint
      es = new EventSource('http://localhost:3001/api/events');

      es.addEventListener('connected', () => {
        // Connected successfully
      });

      es.addEventListener('focus-item', (event: any) => {
        try {
          const data = JSON.parse(event.data);
          handleFocusRequest({
            objectId: data.objectId,
          });
        } catch (_) {}
      });

      // Handle new items (todos, agents) created via API
      es.addEventListener('new-item', (event: any) => {
        try {
          const data = JSON.parse(event.data);
          const newItem = data.item;
          if (!newItem) return;

          // Position the item at viewport center + 500px in both X and Y
          try {
            const center = (window as any).getViewportCenterWorld?.();
            if (center) {
              const width = newItem.width || 420;
              const height = newItem.height || 300;
              const x = Math.round(center.x - width / 2 + 500); // Offset 500px to the right
              const y = Math.round(center.y - height / 2 + 500); // Offset 500px down
              newItem.x = x;
              newItem.y = y;
              
              // Persist position to backend
              fetch(`http://localhost:3001/api/board-items/${newItem.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ x, y })
              }).catch(() => {});
            }
          } catch (_) {}

          // Add the new item to the frontend state
          setItems((prev: any[]) => {
            if (prev.some((it) => it.id === newItem.id)) return prev;
            return [...prev, newItem];
          });
        } catch (_) {}
      });

      es.onerror = () => {
        // Browser may retry automatically; no-op
      };
    } catch (_) {}

    return () => {
      if (es) es.close();
    };
  }, [handleFocusRequest]);

  if (isLoading) {
    return (
      <AppContainer style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center',
        fontSize: '18px',
        color: '#666'
      }}>
        Loading board items...
      </AppContainer>
    );
  }

  return (
    <AppContainer>
      <Canvas
        items={items}
        selectedItemId={selectedItemId}
        onUpdateItem={updateItem}
        onDeleteItem={deleteItem}
        onSelectItem={setSelectedItemId}
        onFocusRequest={handleFocusRequest}
        onAddItem={addItem}
        onResetBoard={resetBoard}
      />
    </AppContainer>
  );
}

export default App;