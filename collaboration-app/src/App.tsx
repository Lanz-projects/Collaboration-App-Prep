import { useState } from 'react';
import { LandingPage } from './components/landing-page';
import { MainRoom } from './components/main-room';

type AppState = 'landing' | 'room';

export default function App() {
  const [currentState, setCurrentState] = useState<AppState>('landing');
  const [roomData, setRoomData] = useState({ 
    roomId: '', 
    roomCode: '', 
    displayName: '', 
    password: '',
    isCreator: false 
  });

  const handleJoinRoom = (roomId: string, roomCode: string, displayName: string, password?: string) => {
    setRoomData({ roomId, roomCode, displayName, password: password || '', isCreator: false });
    setCurrentState('room');
  };

  const handleCreateRoom = (roomId: string, roomCode: string, displayName: string, password?: string) => {
    setRoomData({ roomId, roomCode, displayName, password: password || '', isCreator: true });
    setCurrentState('room');
  };

  const handleLeaveRoom = () => {
    setCurrentState('landing');
    setRoomData({ roomId: '', roomCode: '', displayName: '', password: '', isCreator: false });
  };

  return (
    <div className="w-full h-full">
      {currentState === 'landing' ? (
        <LandingPage onJoinRoom={handleJoinRoom} onCreateRoom={handleCreateRoom} />
      ) : (
        <MainRoom
          roomId={roomData.roomId}
          roomCode={roomData.roomCode}
          displayName={roomData.displayName}
          isCreator={roomData.isCreator}
          onLeaveRoom={handleLeaveRoom}
        />
      )}
    </div>
  );
}