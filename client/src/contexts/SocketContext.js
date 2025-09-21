import React, { createContext, useContext, useEffect, useState } from 'react';
import io from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext();

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const { user, isAuthenticated } = useAuth();

  useEffect(() => {
    if (isAuthenticated && user) {
      const newSocket = io(process.env.REACT_APP_SERVER_URL || 'http://localhost:5000');
      
      newSocket.on('connect', () => {
        console.log('Connected to server');
        newSocket.emit('join-user', user.id);
      });

      newSocket.on('product-transferred', (data) => {
        addNotification({
          type: 'info',
          title: 'Product Transferred',
          message: `${data.batchId} transferred from ${data.from} to ${data.to}`,
          timestamp: new Date()
        });
      });

      newSocket.on('low-stock-alert', (data) => {
        addNotification({
          type: 'warning',
          title: 'Low Stock Alert',
          message: `Product ${data.productId} is running low at ${data.facility}`,
          timestamp: new Date()
        });
      });

      newSocket.on('payment-completed', (data) => {
        addNotification({
          type: 'success',
          title: 'Payment Completed',
          message: `Payment of ${data.amount} ${data.currency} completed`,
          timestamp: new Date()
        });
      });

      newSocket.on('new-message', (data) => {
        addNotification({
          type: 'info',
          title: 'New Message',
          message: `Message from ${data.senderName}`,
          timestamp: new Date()
        });
      });

      setSocket(newSocket);

      return () => {
        newSocket.close();
      };
    }
  }, [isAuthenticated, user]);

  const addNotification = (notification) => {
    const id = Date.now().toString();
    setNotifications(prev => [...prev, { ...notification, id }]);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
      removeNotification(id);
    }, 5000);
  };

  const removeNotification = (id) => {
    setNotifications(prev => prev.filter(notif => notif.id !== id));
  };

  const value = {
    socket,
    notifications,
    addNotification,
    removeNotification
  };

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
};