import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { kycService } from '../services';
import { authenticate, authorize } from '../middleware/auth';

interface SubmitKYCRequest {
  level: 'tier1' | 'tier2' | 'tier3';
  personalInfo: {
    firstName: string;
    lastName: string;
    dateOfBirth: string;
    country: string;
    address: string;
    city: string;
    postalCode: string;
    phone: string;
  };
  documentInfo: {
    documentType: 'passport' | 'driver_license' | 'national_id';
    documentNumber: string;
    documentExpiry: string;
  };
  documents: Array<{
    documentType: 'passport' | 'driver_license' | 'national_id' | 'proof_of_address' | 'selfie';
    documentUrl: string;
  }>;
}

interface ManualReviewRequest {
  submissionId: string;
  decision: 'approved' | 'rejected';
  notes: string;
}

export default async function kycRoutes(fastify: FastifyInstance) {
  // Get KYC status for current user
  fastify.get('/status', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;

    try {
      const status = await kycService.getUserKYCStatus(user.id);

      reply.send({
        success: true,
        status,
      });
    } catch (error: any) {
      console.error('Get KYC status error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get KYC status',
      });
    }
  });

  // Submit KYC application
  fastify.post<{ Body: SubmitKYCRequest }>('/submit', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { level, personalInfo, documentInfo, documents } = request.body;
    const user = (request as any).user;

    try {
      // Validate required fields
      if (!level || !personalInfo || !documentInfo || !documents) {
        reply.code(400).send({ error: 'Missing required fields' });
        return;
      }

      // Validate document count based on level
      const requiredDocs = kycService.getRequiredDocuments(level);
      if (documents.length < requiredDocs.length) {
        reply.code(400).send({
          error: `Level ${level} requires ${requiredDocs.length} documents: ${requiredDocs.join(', ')}`,
        });
        return;
      }

      // Parse dates
      const parsedPersonalInfo = {
        ...personalInfo,
        dateOfBirth: new Date(personalInfo.dateOfBirth),
      };

      const parsedDocumentInfo = {
        ...documentInfo,
        documentExpiry: new Date(documentInfo.documentExpiry),
      };

      // Submit KYC application
      const submission = await kycService.submitKYC(
        user.id,
        level,
        parsedPersonalInfo,
        parsedDocumentInfo,
        documents
      );

      reply.send({
        success: true,
        submission,
        message: 'KYC application submitted successfully',
      });
    } catch (error: any) {
      console.error('Submit KYC error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to submit KYC application',
      });
    }
  });

  // Get KYC submission details (user's own)
  fastify.get<{ Params: { submissionId: string } }>('/submissions/:submissionId', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { submissionId } = request.params as any;
    const user = (request as any).user;

    try {
      const submission = await kycService.getSubmissionById(submissionId);

      if (!submission) {
        reply.code(404).send({ error: 'Submission not found' });
        return;
      }

      // Check if user owns this submission
      if (submission.userId !== user.id && user.role !== 'admin') {
        reply.code(403).send({ error: 'Access denied' });
        return;
      }

      const documents = await kycService.getSubmissionDocuments(submissionId);

      reply.send({
        success: true,
        submission,
        documents,
      });
    } catch (error: any) {
      console.error('Get submission error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get submission details',
      });
    }
  });

  // Admin: Get all KYC submissions
  fastify.get('/admin/submissions', {
    preHandler: [authenticate, authorize(['admin', 'moderator'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { status, level, limit = 50, offset = 0 } = request.query as any;

    try {
      // This would call kycService.getAllSubmissions() with filters
      // For now, return mock data
      const submissions = [
        {
          id: 'sub-1',
          userId: 'user-1',
          level: 'tier2',
          status: 'pending',
          firstName: 'John',
          lastName: 'Doe',
          submittedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
          reviewedAt: null,
          reviewedBy: null,
          reviewNotes: null,
          createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
          updatedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        },
        {
          id: 'sub-2',
          userId: 'user-2',
          level: 'tier3',
          status: 'approved',
          firstName: 'Jane',
          lastName: 'Smith',
          submittedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
          reviewedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
          reviewedBy: 'admin-1',
          reviewNotes: 'Automatically approved',
          createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
          updatedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
        },
      ];

      reply.send({
        success: true,
        submissions,
        pagination: {
          limit,
          offset,
          total: submissions.length,
        },
      });
    } catch (error: any) {
      console.error('Get all submissions error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get submissions',
      });
    }
  });

  // Admin: Manual review of KYC submission
  fastify.post<{ Body: ManualReviewRequest }>('/admin/review', {
    preHandler: [authenticate, authorize(['admin', 'moderator'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { submissionId, decision, notes } = request.body;
    const user = (request as any).user;

    try {
      // Validate decision
      if (!['approved', 'rejected'].includes(decision)) {
        reply.code(400).send({ error: 'Invalid decision' });
        return;
      }

      // Perform manual review
      const submission = await kycService.manualReview(
        submissionId,
        user.id,
        decision,
        notes
      );

      reply.send({
        success: true,
        submission,
        message: `KYC submission ${decision} successfully`,
      });
    } catch (error: any) {
      console.error('Manual review error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to review submission',
      });
    }
  });

  // Admin: Get KYC statistics
  fastify.get('/admin/stats', {
    preHandler: [authenticate, authorize(['admin', 'moderator'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const stats = await kycService.getKYCStats();

      reply.send({
        success: true,
        stats,
      });
    } catch (error: any) {
      console.error('Get KYC stats error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get KYC statistics',
      });
    }
  });

  // Get KYC requirements for each level
  fastify.get('/requirements', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const requirements = {
        tier1: {
          description: 'Basic verification',
          requiredDocuments: ['national_id', 'selfie'],
          limits: {
            dailyWithdrawal: 1000,
            dailyTrade: 5000,
            maxBalance: 10000,
          },
        },
        tier2: {
          description: 'Enhanced verification',
          requiredDocuments: ['passport', 'proof_of_address', 'selfie'],
          limits: {
            dailyWithdrawal: 10000,
            dailyTrade: 50000,
            maxBalance: 100000,
          },
        },
        tier3: {
          description: 'Full verification',
          requiredDocuments: ['passport', 'proof_of_address', 'selfie', 'driver_license'],
          limits: {
            dailyWithdrawal: 100000,
            dailyTrade: 500000,
            maxBalance: 1000000,
          },
        },
      };

      reply.send({
        success: true,
        requirements,
      });
    } catch (error: any) {
      console.error('Get requirements error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get KYC requirements',
      });
    }
  });

  // Check if KYC is enabled
  fastify.get('/enabled', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      // Check if KYC is enabled from environment
      const kycEnabled = process.env.KYC_ENABLED === 'true';

      reply.send({
        success: true,
        enabled: kycEnabled,
        minLevel: process.env.KYC_MIN_LEVEL || 'tier1',
        autoApprove: process.env.KYC_AUTO_APPROVE === 'true',
      });
    } catch (error: any) {
      console.error('Check KYC enabled error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to check KYC status',
      });
    }
  });
}