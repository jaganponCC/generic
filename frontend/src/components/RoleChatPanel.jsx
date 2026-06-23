import React, { useState, useRef, useEffect } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import IconButton from '@mui/material/IconButton';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CircularProgress from '@mui/material/CircularProgress';

import SmartToyOutlinedIcon from '@mui/icons-material/SmartToyOutlined';
import SendIcon from '@mui/icons-material/Send';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';

import { API_BASE } from '../utils/api';

/**
 * RoleChatPanel — reusable AI chat panel for any role dashboard.
 *
 * Props:
 *   endpoint   {string}   — full path after API_BASE, e.g. '/lab/chatbot'
 *   placeholder {string}  — input placeholder text
 *   greeting   {string}   — welcome heading
 *   subtitle   {string}   — subtitle under heading
 *   getHeaders {function} — () => headers object with Authorization
 *   user       {object}   — { full_name: string } for avatar initial
 */
const RoleChatPanel = ({ endpoint, placeholder, greeting, subtitle, getHeaders, user }) => {
    const [messages,  setMessages]  = useState([]);
    const [input,     setInput]     = useState('');
    const [loading,   setLoading]   = useState(false);
    const bottomRef = useRef(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const sendMessage = async (e) => {
        e.preventDefault();
        const q = input.trim();
        if (!q) return;

        setMessages(prev => [...prev, { type: 'user', text: q }]);
        setInput('');
        setLoading(true);

        try {
            const res  = await fetch(`${API_BASE}${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...getHeaders() },
                body: JSON.stringify({ question: q }),
            });
            const data = await res.json();
            setMessages(prev => [...prev, { type: 'bot', text: data.success ? data.answer : (data.error || 'No response received.') }]);
        } catch {
            setMessages(prev => [...prev, { type: 'bot', text: 'Connection error. Please try again.' }]);
        }
        setLoading(false);
    };

    const userInitial = (user?.full_name || user?.name || 'U')[0].toUpperCase();

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 130px)', position: 'relative' }}>

            {/* Message area */}
            <Box sx={{ flex: 1, overflowY: 'auto', pb: 14 }}>
                {messages.length === 0 ? (
                    <Stack spacing={3} alignItems="center" justifyContent="center" sx={{ minHeight: '60vh', textAlign: 'center', px: 3 }}>
                        <Box
                            sx={{
                                width: 72, height: 72, borderRadius: '50%',
                                background: 'linear-gradient(135deg, #1890ff, #096dd9)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                            }}
                        >
                            <SmartToyOutlinedIcon sx={{ fontSize: 36, color: '#fff' }} />
                        </Box>
                        <Box>
                            <Typography variant="h5" fontWeight={700} sx={{ mb: 1 }}>
                                {greeting || 'AI Assistant'}
                            </Typography>
                            <Typography color="text.secondary" sx={{ maxWidth: 440 }}>
                                {subtitle || 'Ask me anything about your current work context.'}
                            </Typography>
                        </Box>
                    </Stack>
                ) : (
                    <Box sx={{ maxWidth: 720, mx: 'auto', pb: 4 }}>
                        {/* Clear button */}
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end', position: 'sticky', top: 0, zIndex: 10, pt: 1 }}>
                            <IconButton
                                size="small"
                                onClick={() => setMessages([])}
                                sx={{ bgcolor: 'background.paper', boxShadow: 1, '&:hover': { color: 'error.main' } }}
                                title="Clear conversation"
                            >
                                <DeleteOutlineIcon fontSize="small" />
                            </IconButton>
                        </Box>

                        <Stack spacing={2.5}>
                            {messages.map((msg, i) => (
                                <Box
                                    key={i}
                                    sx={{
                                        display: 'flex',
                                        flexDirection: msg.type === 'user' ? 'row-reverse' : 'row',
                                        gap: 1.5, alignItems: 'flex-start',
                                    }}
                                >
                                    {/* Avatar */}
                                    <Box
                                        sx={{
                                            width: 36, height: 36, borderRadius: '50%', flexShrink: 0,
                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                            fontSize: '0.85rem', fontWeight: 700,
                                            bgcolor: msg.type === 'bot' ? 'primary.main' : 'action.hover',
                                            color: msg.type === 'bot' ? '#fff' : 'text.secondary',
                                        }}
                                    >
                                        {msg.type === 'bot' ? <SmartToyOutlinedIcon fontSize="small" /> : userInitial}
                                    </Box>

                                    {/* Bubble */}
                                    <Card
                                        elevation={0}
                                        sx={{
                                            maxWidth: '80%',
                                            bgcolor: msg.type === 'user' ? 'primary.main' : 'background.paper',
                                            border: msg.type === 'user' ? 'none' : '1px solid',
                                            borderColor: 'divider',
                                            borderRadius: msg.type === 'user' ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                                        }}
                                    >
                                        <CardContent sx={{ py: 1.5, px: 2, '&:last-child': { pb: 1.5 } }}>
                                            <Typography
                                                variant="body2"
                                                sx={{
                                                    color: msg.type === 'user' ? '#fff' : 'text.primary',
                                                    whiteSpace: 'pre-wrap', lineHeight: 1.7,
                                                }}
                                            >
                                                {msg.text}
                                            </Typography>
                                        </CardContent>
                                    </Card>
                                </Box>
                            ))}

                            {/* Loading indicator */}
                            {loading && (
                                <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
                                    <Box sx={{ width: 36, height: 36, borderRadius: '50%', bgcolor: 'primary.main', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
                                        <SmartToyOutlinedIcon fontSize="small" />
                                    </Box>
                                    <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: '18px 18px 18px 4px' }}>
                                        <CardContent sx={{ py: 1.5, px: 2, '&:last-child': { pb: 1.5 } }}>
                                            <CircularProgress size={18} />
                                        </CardContent>
                                    </Card>
                                </Box>
                            )}

                            <div ref={bottomRef} />
                        </Stack>
                    </Box>
                )}
            </Box>

            {/* Input bar */}
            <Box
                sx={{
                    position: 'absolute', bottom: 16,
                    left: '50%', transform: 'translateX(-50%)',
                    width: '100%', maxWidth: 720, px: 2, zIndex: 20,
                }}
            >
                <Box
                    component="form"
                    onSubmit={sendMessage}
                    sx={{
                        display: 'flex', alignItems: 'center', gap: 1,
                        p: 1, bgcolor: 'background.paper',
                        borderRadius: 3, boxShadow: 6,
                        border: 1, borderColor: 'divider',
                    }}
                >
                    <TextField
                        fullWidth
                        size="small"
                        value={input}
                        onChange={e => setInput(e.target.value)}
                        placeholder={placeholder || 'Ask something…'}
                        disabled={loading}
                        sx={{ '& .MuiOutlinedInput-notchedOutline': { border: 'none' } }}
                    />
                    <IconButton
                        type="submit"
                        disabled={loading || !input.trim()}
                        color="primary"
                        sx={{
                            bgcolor: 'primary.main', color: '#fff',
                            '&:hover': { bgcolor: 'primary.dark' },
                            '&:disabled': { opacity: 0.4 },
                        }}
                    >
                        <SendIcon fontSize="small" />
                    </IconButton>
                </Box>
                <Typography variant="caption" color="text.secondary" align="center" sx={{ display: 'block', mt: 0.5, opacity: 0.7 }}>
                    AI assistance can make mistakes. Always verify critical information.
                </Typography>
            </Box>
        </Box>
    );
};

export default RoleChatPanel;
