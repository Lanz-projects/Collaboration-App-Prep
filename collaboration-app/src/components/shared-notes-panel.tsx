import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Textarea } from './ui/textarea';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Avatar, AvatarFallback } from './ui/avatar';
import { Lock, Edit3, Clock, FileText, Users } from 'lucide-react';

interface SharedNotesPanelProps {
  isVisible: boolean;
  onClose: () => void;
  currentUser: string;
  participants: Array<{ name: string; isLocal: boolean }>;
}

type NotesState = 'initial' | 'editing' | 'viewing';

export function SharedNotesPanel({ isVisible, onClose, currentUser, participants }: SharedNotesPanelProps) {
  const [notes, setNotes] = useState('Meeting started at ' + new Date().toLocaleTimeString() + '\n\nShared notes for all participants:\n\n');
  const [notesState, setNotesState] = useState<NotesState>('initial');
  const [editingUser, setEditingUser] = useState<string | null>(null);
  const [isRequestingEdit, setIsRequestingEdit] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date>(new Date());
  const [viewersList, setViewersList] = useState<string[]>([]);

  const isCurrentUserEditing = editingUser === currentUser;
  const isReadOnly = notesState === 'viewing' || (notesState === 'editing' && !isCurrentUserEditing);
  //const canEdit = notesState === 'initial';

  // Simulate other users viewing and editing
  useEffect(() => {
    // Simulate viewers list
    const otherParticipants = participants.filter(p => p.name !== currentUser);
    const activeViewers = otherParticipants.slice(0, Math.floor(Math.random() * otherParticipants.length) + 1);
    setViewersList(activeViewers.map(p => p.name));
  }, [participants, currentUser]);

  // Separate effect for simulating editing
  useEffect(() => {
    if (notesState === 'initial' && notes.length > 100) {
      const otherParticipants = participants.filter(p => p.name !== currentUser);
      const timer = setTimeout(() => {
        const randomEditor = otherParticipants[Math.floor(Math.random() * otherParticipants.length)];
        if (randomEditor) {
          setEditingUser(randomEditor.name);
          setNotesState('viewing');
          
          // Simulate typing updates
          const typingTimer = setInterval(() => {
            setNotes(prev => {
              const additions = [
                '\n• New action item: Follow up on budget approval',
                '\n• Key decision: Move forward with Q4 planning',
                '\n• Note: Need to schedule client review meeting',
                ' (updated)',
                '\n• Risk identified: Resource allocation needs review'
              ];
              return prev + additions[Math.floor(Math.random() * additions.length)];
            });
            setLastSaved(new Date());
          }, 2000);
          
          setTimeout(() => {
            clearInterval(typingTimer);
            setEditingUser(null);
            setNotesState('initial');
          }, 10000);
        }
      }, 7000);
      return () => clearTimeout(timer);
    }
  }, [notesState, participants, currentUser]);

  const handleEditClick = () => {
    if (notesState === 'initial') {
      setNotesState('editing');
      setEditingUser(currentUser);
    }
  };

  const handleStopEditing = () => {
    setNotesState('initial');
    setEditingUser(null);
    setLastSaved(new Date());
  };

  const handleRequestEdit = () => {
    setIsRequestingEdit(true);
    // Simulate request timeout
    setTimeout(() => {
      setIsRequestingEdit(false);
      // Simulate permission granted
      if (Math.random() > 0.3) {
        setEditingUser(null);
        setNotesState('initial');
      }
    }, 3000);
  };

  const handleNotesChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setNotes(e.target.value);
    setLastSaved(new Date());
  };

  if (!isVisible) return null;

  return (
    <div className="w-80 h-full border-l border-border bg-background">
      <Card className="h-full rounded-none border-0">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5" />
            <CardTitle>Shared Notes</CardTitle>
          </div>
          <button 
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground" 
            title="temp"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
            
          </button>
        </CardHeader>
        <CardContent className="flex flex-col h-full pb-4">
          {/* Collaboration Info */}
          <div className="mb-3 p-2 bg-muted/50 rounded-lg">
            <p className="text-xs text-muted-foreground">
              Collaborative notes - all participants can view and edit
            </p>
          </div>

          {/* Current Viewers */}
          {viewersList.length > 0 && (
            <div className="mb-3 p-2 bg-blue-50 dark:bg-blue-950/30 rounded-lg">
              <div className="flex items-center gap-2 mb-1">
                <Users className="w-3 h-3 text-blue-600" />
                <span className="text-xs text-blue-600">Currently viewing:</span>
              </div>
              <div className="flex items-center gap-1 flex-wrap">
                {viewersList.map((viewer) => (
                  <div key={viewer} className="flex items-center gap-1">
                    <Avatar className="w-4 h-4">
                      <AvatarFallback className="text-xs">
                        {viewer.split(' ').map(n => n[0]).join('').toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-xs text-blue-600">{viewer.split(' ')[0]}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Editor State Indicator */}
          {editingUser && (
            <div className="flex items-center gap-2 mb-3 p-2 bg-muted rounded-lg">
              <Avatar className="w-6 h-6">
                <AvatarFallback className="text-xs">
                  {editingUser.split(' ').map(n => n[0]).join('').toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <span className="text-sm">
                {editingUser === currentUser ? 'You are editing...' : `${editingUser} is editing...`}
              </span>
              {editingUser !== currentUser && (
                <div className="flex gap-1 ml-auto">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                </div>
              )}
            </div>
          )}

          {/* Notes Text Area */}
          <div className="flex-1 mb-4 relative">
            {notesState === 'initial' && !editingUser ? (
              <div className="h-full">
                <div 
                  className="h-full bg-muted/30 border border-dashed border-border rounded-lg p-4 cursor-pointer hover:bg-muted/50 transition-colors flex flex-col justify-center items-center text-center"
                  onClick={handleEditClick}
                >
                  <Edit3 className="w-8 h-8 text-muted-foreground mb-2" />
                  <p className="text-muted-foreground mb-1">Click to edit shared notes</p>
                  <p className="text-sm text-muted-foreground">
                    Add meeting notes that everyone can see
                  </p>
                </div>
              </div>
            ) : (
              <Textarea
                value={notes}
                onChange={handleNotesChange}
                placeholder="Add shared meeting notes here..."
                className={`h-full resize-none border-0 p-0 focus-visible:ring-0 ${
                  isReadOnly ? 'bg-muted/30 cursor-default' : 'bg-background'
                }`}
                readOnly={isReadOnly}
              />
            )}
          </div>

          {/* Action Buttons */}
          <div className="space-y-3">
            {notesState === 'initial' && !editingUser && (
              <Button onClick={handleEditClick} className="w-full" variant="outline">
                <Edit3 className="w-4 h-4 mr-2" />
                Edit Shared Notes
              </Button>
            )}

            {notesState === 'editing' && isCurrentUserEditing && (
              <Button onClick={handleStopEditing} className="w-full">
                Stop Editing
              </Button>
            )}

            {notesState === 'viewing' && editingUser && editingUser !== currentUser && (
              <Button 
                onClick={handleRequestEdit} 
                className="w-full" 
                variant="outline"
                disabled={isRequestingEdit}
              >
                {isRequestingEdit ? (
                  <>
                    <Clock className="w-4 h-4 mr-2 animate-spin" />
                    Requesting access...
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 mr-2" />
                    Request to Edit
                  </>
                )}
              </Button>
            )}
          </div>

          {/* Status Indicators */}
          <div className="flex items-center gap-2 mt-3 pt-3 border-t border-border">
            <Badge variant="outline" className="text-xs">
              {editingUser ? 'Live editing' : 'Real-time sync'}
            </Badge>
            <span className="text-xs text-muted-foreground">
              Last saved: {lastSaved.toLocaleTimeString()}
            </span>
          </div>

          {/* Participants Count */}
          <div className="flex items-center justify-center gap-2 mt-2 text-xs text-muted-foreground">
            <Users className="w-3 h-3" />
            <span>{participants.length} participants have access</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}