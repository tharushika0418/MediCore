package com.medicore.analyticsservice.kafka;

import com.google.protobuf.InvalidProtocolBufferException;
import com.medicore.analyticsservice.service.AnalyticsService;
import com.medicore.patient.events.PatientEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.support.KafkaHeaders;
import org.springframework.messaging.handler.annotation.Header;
import org.springframework.stereotype.Service;

import java.time.Instant;

/**
 * Consumes patient events from the "patient" Kafka topic.
 * <p>
 * Uses its own consumer group ("analytics-service"), so it receives every event
 * independently of other consumers such as notification-service.
 */
@Service
public class KafkaConsumer {

    private static final Logger log = LoggerFactory.getLogger(KafkaConsumer.class);

    private final AnalyticsService analyticsService;

    public KafkaConsumer(AnalyticsService analyticsService) {
        this.analyticsService = analyticsService;
    }

    // timestamp = when patient-service published the event (set by the Kafka producer)
    @KafkaListener(topics = "patient", groupId = "analytics-service")
    public void consumeEvent(byte[] event, @Header(KafkaHeaders.RECEIVED_TIMESTAMP) long timestamp) {
        try {
            PatientEvent patientEvent = PatientEvent.parseFrom(event);

            log.info("Received PatientEvent: patientId={}, eventType={}",
                    patientEvent.getPatientId(),
                    patientEvent.getEventType());

            analyticsService.recordEvent(patientEvent, Instant.ofEpochMilli(timestamp));

        } catch (InvalidProtocolBufferException e) {
            log.error("Error deserializing PatientEvent ({} bytes)", event.length, e);
        }
    }
}
