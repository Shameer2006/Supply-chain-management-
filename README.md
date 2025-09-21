# Tea Supply Chain Blockchain Management System

A comprehensive blockchain-based supply chain management system specifically designed for tea export and import operations. This system provides end-to-end traceability, transparency, and automation for tea products from farm to consumer.

## Features

### Core Functionality
- **Product Traceability**: Complete journey tracking from farm to consumer
- **Multi-Party Management**: Seamless coordination between farmers, processors, exporters, importers, and retailers
- **Smart Contracts**: Automated execution of agreements and payments
- **Quality Assurance**: Integrated testing and certification management
- **Regulatory Compliance**: Automated document generation and compliance tracking
- **Real-time Analytics**: Comprehensive business intelligence and reporting

### Advanced Features
- **Blockchain Integration**: Immutable transaction records using Hyperledger Fabric
- **IoT Integration**: Real-time environmental monitoring and sensor data
- **Mobile Support**: Offline-capable mobile applications for field operations
- **Secure Messaging**: End-to-end encrypted communication between stakeholders
- **Financial Management**: Multi-currency support with automated payments
- **Inventory Management**: Real-time tracking with automated reorder points

## Technology Stack

### Backend
- **Runtime**: Node.js with Express.js
- **Database**: MongoDB (primary), PostgreSQL (analytics)
- **Cache**: Redis
- **Blockchain**: Hyperledger Fabric
- **Message Queue**: Apache Kafka
- **File Storage**: IPFS

### Frontend
- **Framework**: React.js with TypeScript
- **UI Library**: Material-UI
- **State Management**: Context API
- **Charts**: Recharts
- **Maps**: Leaflet

### Mobile
- **Framework**: React Native
- **Offline Storage**: SQLite
- **Camera Integration**: Native camera APIs

## Project Structure

```
tea-supply-chain-blockchain/
├── src/                          # Backend source code
│   ├── models/                   # Database models
│   │   ├── TeaProduct.js
│   │   ├── Stakeholder.js
│   │   ├── SupplyChainTransaction.js
│   │   ├── InventoryItem.js
│   │   ├── ComplianceDocument.js
│   │   ├── SecureMessage.js
│   │   ├── FinancialTransaction.js
│   │   └── SmartContract.js
│   ├── routes/                   # API routes
│   │   ├── auth.js
│   │   ├── products.js
│   │   ├── traceability.js
│   │   ├── inventory.js
│   │   ├── compliance.js
│   │   ├── analytics.js
│   │   ├── messaging.js
│   │   └── financial.js
│   ├── middleware/               # Express middleware
│   │   ├── auth.js
│   │   └── errorHandler.js
│   ├── utils/                    # Utility functions
│   │   ├── logger.js
│   │   └── helpers.js
│   └── server.js                 # Main server file
├── client/                       # React frontend
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── contexts/
│   │   └── App.js
│   └── package.json
├── blockchain/                   # Smart contracts (to be added)
├── mobile/                       # React Native app (to be added)
├── docs/                         # Documentation
├── tests/                        # Test files
├── package.json
├── .env.example
└── README.md
```

## Installation

### Prerequisites
- Node.js (v16 or higher)
- MongoDB
- Redis
- Docker (optional, for containerized deployment)

### Backend Setup

1. Clone the repository:
```bash
git clone <repository-url>
cd tea-supply-chain-blockchain
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.example .env
# Edit .env with your configuration
```

4. Start the development server:
```bash
npm run dev
```

### Frontend Setup

1. Navigate to client directory:
```bash
cd client
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm start
```

## API Documentation

### Authentication Endpoints

#### POST /api/auth/register
Register a new stakeholder in the system.

**Request Body:**
```json
{
  "name": "Tea Farm Co.",
  "email": "contact@teafarm.com",
  "password": "securepassword",
  "type": "farmer",
  "location": {
    "country": "Sri Lanka",
    "region": "Nuwara Eliya",
    "coordinates": {
      "latitude": 6.9497,
      "longitude": 80.7891
    }
  }
}
```

#### POST /api/auth/login
Authenticate a stakeholder.

**Request Body:**
```json
{
  "email": "contact@teafarm.com",
  "password": "securepassword"
}
```

### Product Management Endpoints

#### POST /api/products
Create a new tea product batch.

**Request Body:**
```json
{
  "variety": "Ceylon Black Tea",
  "origin": {
    "farm": "Highland Tea Estate",
    "region": "Nuwara Eliya",
    "country": "Sri Lanka",
    "coordinates": {
      "latitude": 6.9497,
      "longitude": 80.7891
    }
  },
  "cultivation": {
    "method": "organic",
    "harvestDate": "2024-01-15",
    "processingMethod": "Orthodox"
  },
  "quantity": {
    "amount": 1000,
    "unit": "kg"
  }
}
```

#### GET /api/products
Retrieve products with filtering and pagination.

**Query Parameters:**
- `page`: Page number (default: 1)
- `limit`: Items per page (default: 10)
- `variety`: Filter by tea variety
- `country`: Filter by origin country
- `status`: Filter by product status
- `method`: Filter by cultivation method

#### GET /api/products/:identifier
Get a specific product by ID or batch ID.

#### GET /api/products/:identifier/qr
Generate QR code for product traceability.

### Traceability Endpoints

#### GET /api/traceability/product/:identifier
Get complete traceability history for a product.

#### POST /api/traceability/transfer
Transfer product ownership between stakeholders.

**Request Body:**
```json
{
  "productId": "product_id_here",
  "toPartyId": "recipient_stakeholder_id",
  "transactionType": "export",
  "location": {
    "latitude": 6.9497,
    "longitude": 80.7891,
    "address": "Colombo Port"
  },
  "notes": "Export to UK market"
}
```

### Analytics Endpoints

#### GET /api/analytics/dashboard
Get dashboard analytics data.

#### GET /api/analytics/performance
Get supply chain performance metrics.

## Smart Contracts

The system uses smart contracts for:

1. **Supply Agreements**: Automated contract execution based on delivery milestones
2. **Quality Assurance**: Automatic penalty application for quality violations
3. **Payment Processing**: Escrow and automated payment release
4. **Compliance Verification**: Automated compliance checking

### Contract Types

- **Supply Contract**: Manages product delivery agreements
- **Quality Contract**: Enforces quality standards and penalties
- **Payment Contract**: Handles escrow and automated payments
- **Compliance Contract**: Ensures regulatory compliance

## Mobile Application

The mobile application provides:

- **Offline Capability**: Work without internet connectivity
- **QR Code Scanning**: Quick product identification and data entry
- **GPS Integration**: Automatic location tagging
- **Camera Integration**: Document capture and quality assessment
- **Real-time Sync**: Automatic synchronization when online

## Security Features

- **JWT Authentication**: Secure token-based authentication
- **Role-based Access Control**: Granular permissions system
- **Data Encryption**: End-to-end encryption for sensitive data
- **Blockchain Security**: Immutable transaction records
- **Multi-factor Authentication**: Enhanced security for critical operations

## Deployment

### Docker Deployment

1. Build and run with Docker Compose:
```bash
docker-compose up -d
```

### Manual Deployment

1. Set up production environment variables
2. Build the frontend:
```bash
cd client && npm run build
```
3. Start the production server:
```bash
npm start
```

## Testing

Run the test suite:
```bash
npm test
```

Run specific test categories:
```bash
npm run test:unit
npm run test:integration
npm run test:e2e
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Submit a pull request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Support

For support and questions:
- Email: support@teasupplychain.com
- Documentation: [docs.teasupplychain.com](https://docs.teasupplychain.com)
- Issues: GitHub Issues page

## Roadmap

### Phase 1 (Current)
- ✅ Core backend API
- ✅ Basic frontend dashboard
- ✅ Product management
- ✅ Traceability system

### Phase 2 (Next)
- [ ] Smart contract integration
- [ ] Mobile application
- [ ] IoT sensor integration
- [ ] Advanced analytics

### Phase 3 (Future)
- [ ] AI-powered quality prediction
- [ ] Blockchain interoperability
- [ ] Global marketplace integration
- [ ] Carbon footprint tracking