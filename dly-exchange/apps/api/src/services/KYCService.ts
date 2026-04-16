import { Pool } from 'pg';
import Redis from 'ioredis';
import { EventEmitter } from 'events';
import { config } from 'dotenv';

config();

export interface KYCSubmission {
  id: string;
  userId: string;
  level: 'tier1' | 'tier2' | 'tier3';
  status: 'pending' | 'approved' | 'rejected' | 'under_review';
  firstName: string;
  lastName: string;
  dateOfBirth: Date;
  country: string;
  address: string;
  city: string;
  postalCode: string;
  phone: string;
  documentType: 'passport' | 'driver_license' | 'national_id';
  documentNumber: string;
  documentExpiry: Date;
  submittedAt: Date;
  reviewedAt: Date | null;
  reviewedBy: string | null;
  reviewNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface KYCDocument {
  id: string;
  submissionId: string;
  documentType: 'passport' | 'driver_license' | 'national_id' | 'proof_of_address' | 'selfie';
  documentUrl: string;
  verified: boolean;
  verificationNotes: string | null;
  createdAt: Date;
}

export interface KYCVerificationResult {
  submission: KYCSubmission;
  riskScore: number;
  verificationStatus: 'passed' | 'failed' | 'manual_review';
  reasons: string[];
  suggestedLevel: 'tier1' | 'tier2' | 'tier3';
}

export class KYCService extends EventEmitter {
  private dbPool: Pool;
  private redisClient: Redis;
  private isRunning = false;

  // KYC configuration
  private readonly kycEnabled = process.env.KYC_ENABLED === 'true';
  private readonly kycMinLevel = process.env.KYC_MIN_LEVEL || 'tier1';
  private readonly kycAutoApprove = process.env.KYC_AUTO_APPROVE === 'true';

  // Risk scoring thresholds
  private readonly riskThresholds = {
    low: 30,
    medium: 60,
    high: 80
  };

  constructor(dbPool: Pool, redisClient: Redis) {
    super();
    this.dbPool = dbPool;
    this.redisClient = redisClient;
  }

  /**
   * Start the KYC service
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      console.warn('KYCService is already running');
      return;
    }

    console.log('🚀 Starting KYCService...');
    this.isRunning = true;

    // Process pending submissions if auto-approve is enabled
    if (this.kycAutoApprove) {
      await this.processPendingSubmissions();
    }

    console.log('✅ KYCService started successfully');
  }

  /**
   * Stop the KYC service
   */
  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    console.log('🛑 Stopping KYCService...');
    this.isRunning = false;

    await this.redisClient.quit();
    console.log('✅ KYCService stopped');
  }

  /**
   * Process pending KYC submissions
   */
  private async processPendingSubmissions(): Promise<void> {
    try {
      const pendingSubmissions = await this.getPendingSubmissions();

      for (const submission of pendingSubmissions) {
        await this.processSubmission(submission.id);
      }

      console.log(`✅ Processed ${pendingSubmissions.length} pending KYC submissions`);
    } catch (error) {
      console.error('Error processing pending submissions:', error);
    }
  }

  /**
   * Submit KYC application
   */
  async submitKYC(
    userId: string,
    level: 'tier1' | 'tier2' | 'tier3',
    personalInfo: {
      firstName: string;
      lastName: string;
      dateOfBirth: Date;
      country: string;
      address: string;
      city: string;
      postalCode: string;
      phone: string;
    },
    documentInfo: {
      documentType: 'passport' | 'driver_license' | 'national_id';
      documentNumber: string;
      documentExpiry: Date;
    },
    documents: Array<{
      documentType: 'passport' | 'driver_license' | 'national_id' | 'proof_of_address' | 'selfie';
      documentUrl: string;
    }>
  ): Promise<KYCSubmission> {
    if (!this.kycEnabled) {
      throw new Error('KYC is not enabled');
    }

    // Check if user already has an active submission
    const existingSubmission = await this.getUserActiveSubmission(userId);
    if (existingSubmission) {
      throw new Error('You already have an active KYC submission');
    }

    const client = await this.dbPool.connect();

    try {
      await client.query('BEGIN');

      // Convert level to tier (0,1,2)
      const tier = level === 'tier1' ? 0 : level === 'tier2' ? 1 : 2;

      // Update user's personal info in users table
      await client.query(
        `UPDATE users SET
          first_name = $1,
          last_name = $2,
          date_of_birth = $3,
          country = $4,
          phone = $5
        WHERE id = $6`,
        [
          personalInfo.firstName,
          personalInfo.lastName,
          personalInfo.dateOfBirth,
          personalInfo.country,
          personalInfo.phone,
          userId
        ]
      );

      // Create KYC submission (using actual schema)
      const submissionResult = await client.query(
        `INSERT INTO kyc_submissions (
          user_id, tier, status, submitted_at
        ) VALUES ($1, $2, $3, $4)
        RETURNING *`,
        [
          userId,
          tier,
          'pending',
          new Date()
        ]
      );

      const submission = submissionResult.rows[0];

      // Store documents
      for (const doc of documents) {
        await client.query(
          `INSERT INTO kyc_documents (
            submission_id, document_type, document_url, verified, created_at
          ) VALUES ($1, $2, $3, $4, $5)`,
          [submission.id, doc.documentType, doc.documentUrl, false, new Date()]
        );
      }

      await client.query('COMMIT');

      const kycSubmission: KYCSubmission = {
        id: submission.id,
        userId: submission.user_id,
        level: level,
        status: submission.status,
        firstName: personalInfo.firstName,
        lastName: personalInfo.lastName,
        dateOfBirth: personalInfo.dateOfBirth,
        country: personalInfo.country,
        address: personalInfo.address,
        city: personalInfo.city,
        postalCode: personalInfo.postalCode,
        phone: personalInfo.phone,
        documentType: documentInfo.documentType,
        documentNumber: documentInfo.documentNumber,
        documentExpiry: documentInfo.documentExpiry,
        submittedAt: submission.submitted_at,
        reviewedAt: submission.reviewed_at,
        reviewedBy: submission.reviewed_by,
        reviewNotes: submission.rejection_reason,
        createdAt: submission.created_at,
        updatedAt: submission.updated_at
      };

      // Process submission if auto-approve is enabled
      if (this.kycAutoApprove) {
        setTimeout(() => {
          this.processSubmission(submission.id).catch(console.error);
        }, 1000);
      }

      // Emit event
      this.emit('submission_created', {
        userId,
        submissionId: submission.id,
        level,
        status: 'pending'
      });

      console.log(`✅ User ${userId} submitted KYC application (${level})`);
      return kycSubmission;
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Error submitting KYC:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Process a KYC submission
   */
  async processSubmission(submissionId: string): Promise<KYCVerificationResult> {
    console.log(`🔍 Processing KYC submission ${submissionId}...`);

    const client = await this.dbPool.connect();

    try {
      await client.query('BEGIN');

      // Get submission details
      const submission = await this.getSubmissionById(submissionId, client);
      if (!submission) {
        throw new Error('KYC submission not found');
      }

      if (submission.status !== 'pending') {
        throw new Error(`Submission is already ${submission.status}`);
      }

      // Get submission documents
      const documents = await this.getSubmissionDocuments(submissionId, client);

      // Perform verification
      const verificationResult = await this.performVerification(submission, documents);

      // Update submission status
      let newStatus: 'approved' | 'rejected' | 'under_review';
      let reviewNotes = '';

      if (verificationResult.verificationStatus === 'passed') {
        newStatus = 'approved';
        reviewNotes = 'Automatically approved based on verification results';
      } else if (verificationResult.verificationStatus === 'failed') {
        newStatus = 'rejected';
        reviewNotes = `Rejected: ${verificationResult.reasons.join(', ')}`;
      } else {
        newStatus = 'under_review';
        reviewNotes = 'Requires manual review';
      }

      await client.query(
        `UPDATE kyc_submissions
         SET status = $1, reviewed_at = $2, review_notes = $3, updated_at = CURRENT_TIMESTAMP
         WHERE id = $4`,
        [newStatus, new Date(), reviewNotes, submissionId]
      );

      // Update document verification status
      for (const doc of documents) {
        const verified = verificationResult.verificationStatus === 'passed';
        await client.query(
          `UPDATE kyc_documents
           SET verified = $1, verification_notes = $2
           WHERE id = $3`,
          [verified, verificationResult.reasons.join(', '), doc.id]
        );
      }

      await client.query('COMMIT');

      // Update user KYC level if approved
      if (newStatus === 'approved') {
        await this.updateUserKYCLevel(submission.userId, verificationResult.suggestedLevel);
      }

      const result: KYCVerificationResult = {
        submission: {
          ...submission,
          status: newStatus,
          reviewedAt: new Date(),
          reviewNotes,
          updatedAt: new Date()
        },
        riskScore: verificationResult.riskScore,
        verificationStatus: verificationResult.verificationStatus,
        reasons: verificationResult.reasons,
        suggestedLevel: verificationResult.suggestedLevel
      };

      // Emit event
      this.emit('submission_processed', {
        submissionId,
        userId: submission.userId,
        status: newStatus,
        riskScore: verificationResult.riskScore,
        suggestedLevel: verificationResult.suggestedLevel
      });

      console.log(`✅ Processed KYC submission ${submissionId}: ${newStatus} (risk: ${verificationResult.riskScore})`);
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Error processing KYC submission:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Perform KYC verification
   */
  private async performVerification(
    submission: KYCSubmission,
    documents: KYCDocument[]
  ): Promise<{
    riskScore: number;
    verificationStatus: 'passed' | 'failed' | 'manual_review';
    reasons: string[];
    suggestedLevel: 'tier1' | 'tier2' | 'tier3';
  }> {
    let riskScore = 0;
    const reasons: string[] = [];

    // 1. Age verification
    const age = this.calculateAge(submission.dateOfBirth);
    if (age < 18) {
      riskScore += 50;
      reasons.push('Under 18 years old');
    } else if (age < 21) {
      riskScore += 20;
      reasons.push('Under 21 years old');
    }

    // 2. Document expiry check
    const daysUntilExpiry = Math.floor(
      (submission.documentExpiry.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
    );
    if (daysUntilExpiry < 30) {
      riskScore += 30;
      reasons.push('Document expires soon');
    } else if (daysUntilExpiry < 90) {
      riskScore += 10;
    }

    // 3. Country risk assessment
    const countryRisk = this.assessCountryRisk(submission.country);
    riskScore += countryRisk.score;
    if (countryRisk.reason) {
      reasons.push(countryRisk.reason);
    }

    // 4. Document completeness check
    const requiredDocs = this.getRequiredDocuments(submission.level);
    const missingDocs = requiredDocs.filter(
      docType => !documents.some(doc => doc.documentType === docType)
    );

    if (missingDocs.length > 0) {
      riskScore += 40;
      reasons.push(`Missing documents: ${missingDocs.join(', ')}`);
    }

    // 5. Document quality check (simulated)
    const documentQualityScore = this.assessDocumentQuality(documents);
    riskScore += (100 - documentQualityScore) * 0.3; // 30% weight

    // 6. PEP (Politically Exposed Person) check (simulated)
    const pepCheck = await this.checkPEP(
      submission.firstName,
      submission.lastName,
      submission.country
    );
    if (pepCheck.isPEP) {
      riskScore += 70;
      reasons.push(`PEP match: ${pepCheck.reason}`);
    }

    // 7. Sanctions check (simulated)
    const sanctionsCheck = await this.checkSanctions(
      submission.firstName,
      submission.lastName,
      submission.country
    );
    if (sanctionsCheck.isSanctioned) {
      riskScore += 100;
      reasons.push(`Sanctions match: ${sanctionsCheck.reason}`);
    }

    // Cap risk score at 100
    riskScore = Math.min(100, Math.max(0, riskScore));

    // Determine verification status
    let verificationStatus: 'passed' | 'failed' | 'manual_review';
    if (riskScore >= this.riskThresholds.high) {
      verificationStatus = 'failed';
    } else if (riskScore >= this.riskThresholds.medium) {
      verificationStatus = 'manual_review';
    } else {
      verificationStatus = 'passed';
    }

    // Determine suggested KYC level based on risk
    let suggestedLevel: 'tier1' | 'tier2' | 'tier3';
    if (riskScore < 20) {
      suggestedLevel = 'tier3'; // Lowest risk, highest level
    } else if (riskScore < 50) {
      suggestedLevel = 'tier2';
    } else {
      suggestedLevel = 'tier1'; // Highest risk, lowest level
    }

    return {
      riskScore,
      verificationStatus,
      reasons,
      suggestedLevel
    };
  }

  /**
   * Calculate age from date of birth
   */
  private calculateAge(dateOfBirth: Date): number {
    const today = new Date();
    let age = today.getFullYear() - dateOfBirth.getFullYear();
    const monthDiff = today.getMonth() - dateOfBirth.getMonth();

    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dateOfBirth.getDate())) {
      age--;
    }

    return age;
  }

  /**
   * Assess country risk
   */
  private assessCountryRisk(country: string): { score: number; reason: string | null } {
    // High-risk countries (simplified list)
    const highRiskCountries = ['IR', 'KP', 'SY', 'CU', 'SD'];
    const mediumRiskCountries = ['RU', 'CN', 'VE', 'BY', 'MM'];

    if (highRiskCountries.includes(country.toUpperCase())) {
      return { score: 60, reason: 'High-risk country' };
    } else if (mediumRiskCountries.includes(country.toUpperCase())) {
      return { score: 30, reason: 'Medium-risk country' };
    }

    return { score: 0, reason: null };
  }

  /**
   * Get required documents for KYC level
   */
  getRequiredDocuments(level: 'tier1' | 'tier2' | 'tier3'): string[] {
    switch (level) {
      case 'tier1':
        return ['national_id', 'selfie'];
      case 'tier2':
        return ['passport', 'proof_of_address', 'selfie'];
      case 'tier3':
        return ['passport', 'proof_of_address', 'selfie', 'driver_license'];
      default:
        return ['national_id', 'selfie'];
    }
  }

  /**
   * Assess document quality (simulated)
   */
  private assessDocumentQuality(documents: KYCDocument[]): number {
    // Simulate document quality assessment
    let totalScore = 0;

    for (const doc of documents) {
      // Simulate different quality scores based on document type
      const baseScores: Record<string, number> = {
        'passport': 90,
        'driver_license': 85,
        'national_id': 80,
        'proof_of_address': 75,
        'selfie': 70
      };

      totalScore += baseScores[doc.documentType] || 70;
    }

    return documents.length > 0 ? totalScore / documents.length : 0;
  }

  /**
   * Check for PEP (Politically Exposed Person) - simulated
   */
  private async checkPEP(
    firstName: string,
    lastName: string,
    country: string
  ): Promise<{ isPEP: boolean; reason: string | null }> {
    // Simulate PEP database check
    // In reality, this would call an external PEP screening service
    const pepNames = [
      'john doe',
      'jane smith',
      'robert johnson'
    ];

    const fullName = `${firstName.toLowerCase()} ${lastName.toLowerCase()}`;
    const isPEP = pepNames.includes(fullName);

    if (isPEP) {
      return { isPEP: true, reason: 'Name matches PEP database' };
    }

    // Check country-specific PEP lists
    const highRiskCountries = ['RU', 'CN', 'VE', 'BY', 'MM'];
    if (highRiskCountries.includes(country.toUpperCase())) {
      // Simulate higher chance of PEP in high-risk countries
      const randomCheck = Math.random() < 0.1; // 10% chance
      if (randomCheck) {
        return { isPEP: true, reason: 'Potential PEP from high-risk country' };
      }
    }

    return { isPEP: false, reason: null };
  }

  /**
   * Check for sanctions - simulated
   */
  private async checkSanctions(
    firstName: string,
    lastName: string,
    country: string
  ): Promise<{ isSanctioned: boolean; reason: string | null }> {
    // Simulate sanctions database check
    // In reality, this would call an external sanctions screening service
    const sanctionedNames = [
      'osama bin laden',
      'saddam hussein',
      'kim jong un'
    ];

    const sanctionedCountries = ['IR', 'KP', 'SY', 'CU', 'SD'];

    const fullName = `${firstName.toLowerCase()} ${lastName.toLowerCase()}`;
    const isNameSanctioned = sanctionedNames.includes(fullName);
    const isCountrySanctioned = sanctionedCountries.includes(country.toUpperCase());

    if (isNameSanctioned) {
      return { isSanctioned: true, reason: 'Name matches sanctions list' };
    }

    if (isCountrySanctioned) {
      return { isSanctioned: true, reason: 'Country is under sanctions' };
    }

    // Check for partial name matches
    const partialMatches = sanctionedNames.some(name =>
      name.includes(firstName.toLowerCase()) || name.includes(lastName.toLowerCase())
    );

    if (partialMatches) {
      return { isSanctioned: true, reason: 'Partial name match with sanctions list' };
    }

    return { isSanctioned: false, reason: null };
  }

  /**
   * Get pending KYC submissions
   */
  private async getPendingSubmissions(): Promise<KYCSubmission[]> {
    const result = await this.dbPool.query(
      `SELECT * FROM kyc_submissions
       WHERE status = 'pending'
       ORDER BY submitted_at ASC`
    );

    return result.rows.map(row => this.mapSubmissionRow(row));
  }

  /**
   * Get active submission for a user
   */
  private async getUserActiveSubmission(userId: string): Promise<KYCSubmission | null> {
    const result = await this.dbPool.query(
      `SELECT * FROM kyc_submissions
       WHERE user_id = $1 AND status IN ('pending', 'under_review')
       ORDER BY submitted_at DESC
       LIMIT 1`,
      [userId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    return this.mapSubmissionRow(result.rows[0]);
  }

  /**
   * Get submission by ID
   */
  async getSubmissionById(submissionId: string): Promise<KYCSubmission | null> {
    const result = await this.dbPool.query(
      `SELECT
        ks.*,
        u.first_name,
        u.last_name,
        u.date_of_birth,
        u.country,
        u.phone
      FROM kyc_submissions ks
      LEFT JOIN users u ON ks.user_id = u.id
      WHERE ks.id = $1`,
      [submissionId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    return this.mapSubmissionRow(result.rows[0]);
  }

  /**
   * Get documents for a submission
   */
  async getSubmissionDocuments(submissionId: string): Promise<KYCDocument[]> {
    const result = await this.dbPool.query(
      `SELECT * FROM kyc_documents WHERE submission_id = $1 ORDER BY created_at ASC`,
      [submissionId]
    );

    return result.rows.map(row => ({
      id: row.id,
      submissionId: row.submission_id,
      documentType: row.document_type,
      documentUrl: row.document_url,
      verified: row.verified,
      verificationNotes: row.verification_notes,
      createdAt: row.created_at
    }));
  }

  /**
   * Update user KYC level
   */
  private async updateUserKYCLevel(userId: string, level: 'tier1' | 'tier2' | 'tier3'): Promise<void> {
    const tier = level === 'tier1' ? 0 : level === 'tier2' ? 1 : 2;

    await this.dbPool.query(
      `UPDATE users
       SET kyc_tier = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [tier, userId]
    );

    console.log(`✅ Updated user ${userId} KYC level to ${level} (tier ${tier})`);
  }

  /**
   * Map database row to KYCSubmission object
   */
  private mapSubmissionRow(row: any): KYCSubmission {
    // Convert tier (0,1,2) to level (tier1,tier2,tier3)
    const level = row.tier === 0 ? 'tier1' : row.tier === 1 ? 'tier2' : 'tier3';

    return {
      id: row.id,
      userId: row.user_id,
      level: level,
      status: row.status,
      firstName: row.first_name || '',
      lastName: row.last_name || '',
      dateOfBirth: row.date_of_birth,
      country: row.country || '',
      address: '', // Not stored in current schema
      city: '', // Not stored in current schema
      postalCode: '', // Not stored in current schema
      phone: row.phone || '',
      documentType: '', // Not stored in current schema
      documentNumber: '', // Not stored in current schema
      documentExpiry: null, // Not stored in current schema
      submittedAt: row.submitted_at,
      reviewedAt: row.reviewed_at,
      reviewedBy: row.reviewed_by,
      reviewNotes: row.rejection_reason,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  /**
   * Get KYC submission status for a user
   */
  async getUserKYCStatus(userId: string): Promise<{
    hasSubmission: boolean;
    currentLevel: 'tier1' | 'tier2' | 'tier3' | 'none';
    submission: KYCSubmission | null;
    documents: KYCDocument[];
  }> {
    try {
      // Get user's current KYC level from users table
      const userResult = await this.dbPool.query(
        `SELECT kyc_tier FROM users WHERE id = $1`,
        [userId]
      );

      let currentLevel: 'tier1' | 'tier2' | 'tier3' | 'none' = 'none';
      if (userResult.rows.length > 0) {
        const tier = userResult.rows[0].kyc_tier;
        if (tier === 0) currentLevel = 'tier1';
        else if (tier === 1) currentLevel = 'tier2';
        else if (tier === 2) currentLevel = 'tier3';
      }

      // Get latest submission
      const submission = await this.getUserActiveSubmission(userId);
      let documents: KYCDocument[] = [];

      if (submission) {
        documents = await this.getSubmissionDocuments(submission.id);
      }

      return {
        hasSubmission: !!submission,
        currentLevel: currentLevel as 'tier1' | 'tier2' | 'tier3' | 'none',
        submission,
        documents
      };
    } catch (error) {
      console.error('Error getting user KYC status:', error);
      throw error;
    }
  }

  /**
   * Manually review a KYC submission
   */
  async manualReview(
    submissionId: string,
    reviewerId: string,
    decision: 'approved' | 'rejected',
    notes: string
  ): Promise<KYCSubmission> {
    const client = await this.dbPool.connect();

    try {
      await client.query('BEGIN');

      const submission = await this.getSubmissionById(submissionId, client);
      if (!submission) {
        throw new Error('KYC submission not found');
      }

      if (submission.status !== 'under_review') {
        throw new Error(`Submission is not under review (current status: ${submission.status})`);
      }

      await client.query(
        `UPDATE kyc_submissions
         SET status = $1, reviewed_at = $2, reviewed_by = $3, review_notes = $4, updated_at = CURRENT_TIMESTAMP
         WHERE id = $5`,
        [decision, new Date(), reviewerId, notes, submissionId]
      );

      // Update document verification status
      await client.query(
        `UPDATE kyc_documents
         SET verified = $1, verification_notes = $2
         WHERE submission_id = $3`,
        [decision === 'approved', notes, submissionId]
      );

      // Update user KYC level if approved
      if (decision === 'approved') {
        await this.updateUserKYCLevel(submission.userId, submission.level);
      }

      await client.query('COMMIT');

      const updatedSubmission = await this.getSubmissionById(submissionId);
      if (!updatedSubmission) {
        throw new Error('Failed to retrieve updated submission');
      }

      // Emit event
      this.emit('submission_reviewed', {
        submissionId,
        userId: submission.userId,
        reviewerId,
        decision,
        notes
      });

      console.log(`✅ Reviewer ${reviewerId} ${decision} KYC submission ${submissionId}`);
      return updatedSubmission;
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Error in manual review:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Get KYC statistics
   */
  async getKYCStats(): Promise<{
    totalSubmissions: number;
    pending: number;
    approved: number;
    rejected: number;
    underReview: number;
    byLevel: Record<string, number>;
  }> {
    try {
      // Get overall stats
      const statsResult = await this.dbPool.query(`
        SELECT
          COUNT(*) as total,
          COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending,
          COUNT(CASE WHEN status = 'approved' THEN 1 END) as approved,
          COUNT(CASE WHEN status = 'rejected' THEN 1 END) as rejected,
          COUNT(CASE WHEN status = 'under_review' THEN 1 END) as under_review
        FROM kyc_submissions
      `);

      // Get stats by tier (0,1,2) and convert to level strings
      const tierResult = await this.dbPool.query(`
        SELECT tier, COUNT(*) as count
        FROM kyc_submissions
        GROUP BY tier
      `);

      const byLevel: Record<string, number> = {};
      tierResult.rows.forEach(row => {
        // Convert tier number to level string: 0 -> tier1, 1 -> tier2, 2 -> tier3
        const tier = Number(row.tier);
        const level = tier === 0 ? 'tier1' : tier === 1 ? 'tier2' : 'tier3';
        byLevel[level] = Number(row.count);
      });

      const stats = statsResult.rows[0];
      return {
        totalSubmissions: Number(stats.total),
        pending: Number(stats.pending),
        approved: Number(stats.approved),
        rejected: Number(stats.rejected),
        underReview: Number(stats.under_review),
        byLevel
      };
    } catch (error) {
      console.error('Error getting KYC stats:', error);
      return {
        totalSubmissions: 0,
        pending: 0,
        approved: 0,
        rejected: 0,
        underReview: 0,
        byLevel: {}
      };
    }
  }
}