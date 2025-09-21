const express = require('express');
const ComplianceDocument = require('../models/ComplianceDocument');
const TeaProduct = require('../models/TeaProduct');
const logger = require('../utils/logger');

const router = express.Router();

// Generate compliance documents for export
router.post('/generate-export-docs', async (req, res) => {
  try {
    const { productIds, destinationCountry, exporterInfo } = req.body;

    const documents = [];
    
    for (const productId of productIds) {
      const product = await TeaProduct.findById(productId);
      if (!product) continue;

      // Generate Certificate of Origin
      const originCert = new ComplianceDocument({
        type: 'certificate_of_origin',
        productId: product._id,
        issuer: req.user.id,
        destinationCountry,
        content: {
          productDetails: {
            batchId: product.batchId,
            variety: product.variety,
            origin: product.origin,
            quantity: product.quantity
          },
          exporterInfo,
          certificationDate: new Date()
        },
        status: 'generated'
      });

      await originCert.save();
      documents.push(originCert);

      // Generate Phytosanitary Certificate if organic
      if (product.cultivation.method === 'organic') {
        const phytoCert = new ComplianceDocument({
          type: 'phytosanitary_certificate',
          productId: product._id,
          issuer: req.user.id,
          destinationCountry,
          content: {
            treatmentDetails: 'Organic cultivation - no chemical treatments',
            inspectionDate: new Date(),
            validUntil: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000) // 90 days
          },
          status: 'generated'
        });

        await phytoCert.save();
        documents.push(phytoCert);
      }
    }

    res.json({
      success: true,
      message: 'Compliance documents generated successfully',
      data: { documents }
    });
  } catch (error) {
    logger.error('Document generation error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get compliance status for products
router.get('/status/:productId', async (req, res) => {
  try {
    const { productId } = req.params;
    
    const documents = await ComplianceDocument.find({ productId })
      .populate('issuer', 'name type')
      .sort({ createdAt: -1 });

    const complianceStatus = {
      isCompliant: true,
      requiredDocuments: ['certificate_of_origin', 'quality_certificate'],
      availableDocuments: documents.map(doc => doc.type),
      missingDocuments: [],
      expiringDocuments: []
    };

    // Check for missing documents
    complianceStatus.missingDocuments = complianceStatus.requiredDocuments.filter(
      required => !complianceStatus.availableDocuments.includes(required)
    );

    // Check for expiring documents
    const thirtyDaysFromNow = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    complianceStatus.expiringDocuments = documents.filter(doc => 
      doc.expiryDate && doc.expiryDate <= thirtyDaysFromNow
    );

    complianceStatus.isCompliant = complianceStatus.missingDocuments.length === 0;

    res.json({
      success: true,
      data: {
        complianceStatus,
        documents
      }
    });
  } catch (error) {
    logger.error('Compliance status error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;